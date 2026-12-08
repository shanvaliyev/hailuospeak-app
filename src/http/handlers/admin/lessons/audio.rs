use laravel::http::UploadedFile;
use laravel::model::update;
use laravel::prelude::*;
use laravel::storage;

use crate::models::Lesson;

#[laravel::input]
#[validate(authenticated)]
pub struct LessonAudio {
    #[validate(required, mimes("audio/*", "video/mp4", "video/webm"), max_kilobytes(51200))]
    pub audio: UploadedFile,
}

/// Replaces the native speaker's recording of the lesson.
pub async fn store(mut lesson: Lesson, Valid(input): Valid<LessonAudio>) -> laravel::Result<Redirect> {
    let path = input.audio.store("lessons").disk("local").await?;
    if let Some(previous) = &lesson.audio_path {
        storage::disk("local")?.delete(previous).await?;
    }

    update!(lesson { audio_path: path }).await?;

    Ok(Redirect::back())
}

pub async fn destroy(mut lesson: Lesson) -> laravel::Result<Redirect> {
    if let Some(path) = &lesson.audio_path {
        storage::disk("local")?.delete(path).await?;
    }

    update!(lesson {
        audio_path: None::<String>
    })
    .await?;

    Ok(Redirect::back())
}
