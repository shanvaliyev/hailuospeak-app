use laravel::http::UploadedFile;
use laravel::prelude::*;

use crate::actions;
use crate::models::{Lesson, Recording, Sentence, User};

#[laravel::input]
#[validate(authenticated)]
pub struct NewRecording {
    #[validate(required, max_kilobytes(8192))]
    pub audio: UploadedFile,
    #[validate(required)]
    pub sentence_id: i64,
    #[validate(required, min_value(0), max_value(120_000))]
    pub duration_ms: i32,
}

/// Scores the learner's take on one sentence. Recording the same sentence again replaces the last take.
pub async fn store(
    Authenticated(user): Authenticated<User>,
    lesson: Lesson,
    Valid(input): Valid<NewRecording>,
) -> laravel::Result<Json<Recording>> {
    laravel::abort_unless(lesson.is_visible_to(&user), 404)?;
    laravel::abort_unless(user.can_access(&lesson).await?, 403)?;

    let sentence = lesson
        .sentences()
        .filter(Sentence::id.eq(input.sentence_id))
        .first()
        .await?
        .or_abort(404)?;
    let recording = actions::recordings::save(&user, &lesson, &sentence, &input.audio, input.duration_ms).await?;

    Ok(Json(recording))
}
