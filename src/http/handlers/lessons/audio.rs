use laravel::prelude::*;
use laravel::storage::{self, FileResponse};

use crate::models::{Lesson, User};

/// The native speaker's recording of the whole lesson.
pub async fn show(Authenticated(user): Authenticated<User>, lesson: Lesson) -> laravel::Result<FileResponse> {
    laravel::abort_unless(lesson.is_visible_to(&user), 404)?;

    let path = lesson.audio_path.as_deref().or_abort(404)?;

    storage::disk("local")?.response(path)
}
