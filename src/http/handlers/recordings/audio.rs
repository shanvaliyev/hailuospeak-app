use laravel::prelude::*;
use laravel::storage::{self, FileResponse};

use crate::models::{Attempt, AttemptPolicy, Recording, User};

/// A learner's own take, for listening back.
pub async fn show(Authenticated(user): Authenticated<User>, recording: Recording) -> laravel::Result<FileResponse> {
    let attempt = Attempt::find_or_fail(recording.attempt_id).await?;
    user.authorize(AttemptPolicy::manage, &attempt).await?;

    laravel::abort_if(recording.audio_path.is_empty(), 404)?;

    storage::disk("local")?.response(&recording.audio_path)
}
