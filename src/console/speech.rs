use std::io::Read;
use std::path::Path;

use laravel::config::Section;
use laravel::console::{Console, command};
use laravel::http::client;
use laravel::stream::TryStreamExt;
use laravel::task;
use sha2::{Digest, Sha256};
use tokio::fs;
use tokio::io::AsyncWriteExt;

use crate::config::services;
use crate::services::speech::{MODEL_SHA256, MODEL_SOURCE, Speech};

/// Download the speech model that scores learners' recordings.
#[command("speech:install")]
async fn install(console: &mut Console, config: Section<services::Speech>) -> laravel::Result<()> {
    let path = Speech::model_path();
    if is_the_model(&path).await? {
        console.info("The speech model is already installed.");

        return Ok(());
    }

    let url = format!("{}/{MODEL_SOURCE}", config.hugging_face.trim_end_matches('/'));
    let response = client::get(&url).ensure_successful().stream().await?;
    let size = response.header("content-length").and_then(|size| size.parse().ok());
    let mut progress = console.progress(size.unwrap_or_default(), "Downloading the speech model...")?;

    // The model only takes its name once it's whole, so an interrupted download is never mistaken for it...
    let download = path.with_extension("download");
    if let Some(directory) = path.parent() {
        fs::create_dir_all(directory).await?;
    }
    let mut file = fs::File::create(&download).await?;
    let mut chunks = response.chunks();
    while let Some(chunk) = chunks.try_next().await? {
        file.write_all(&chunk).await?;
        progress.advance(chunk.len() as u64);
    }
    file.flush().await?;

    if !is_the_model(&download).await? {
        fs::remove_file(&download).await?;
        progress.fail("The download isn't the speech model.")?;

        return Err(laravel::Error::msg(format!("{url} doesn't hash to {MODEL_SHA256}")));
    }

    fs::rename(&download, &path).await?;
    progress.finish("Speech model installed.")?;

    Ok(())
}

async fn is_the_model(path: &Path) -> laravel::Result<bool> {
    let path = path.to_owned();

    task::spawn_blocking(move || {
        let Ok(mut file) = std::fs::File::open(path) else {
            return Ok(false);
        };
        let mut hasher = Sha256::new();
        let mut buffer = vec![0; 1 << 20];
        loop {
            let read = file.read(&mut buffer)?;
            if read == 0 {
                break;
            }
            hasher.update(&buffer[..read]);
        }

        Ok(hex::encode(hasher.finalize()) == MODEL_SHA256)
    })
    .await?
}
