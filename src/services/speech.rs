use laravel::http::{UploadedFile, client};
use laravel::prelude::*;
use serde::Deserialize;

use crate::config::services::Speech;
use crate::support::scoring::SpokenWord;

#[derive(Deserialize)]
struct Transcript {
    #[serde(default)]
    words: Vec<SpokenWord>,
}

/// Sends a recording to the speech service and returns the words it heard.
pub async fn transcribe(audio: &UploadedFile) -> laravel::Result<Vec<SpokenWord>> {
    let config = laravel::config();
    let url = &config.section::<Speech>().transcribe_url;

    let transcript: Transcript = client::post(url)
        .attach("audio_file", audio)
        .timeout(120.seconds())
        .ensure_successful()
        .await?
        .json()?;

    Ok(transcript.words)
}
