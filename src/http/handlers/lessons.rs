pub mod audio;
pub mod recordings;

use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::http::handlers::pricing;
use crate::models::{Attempt, Lesson, Recording, Sentence, User};
use crate::support::catalog::TopicTag;

/// The practice room: one sentence at a time, picking up where the learner stopped.
pub async fn show(
    Authenticated(user): Authenticated<User>,
    session: Session,
    mut lesson: Lesson,
) -> laravel::Result<Response> {
    laravel::abort_unless(lesson.is_visible_to(&user), 404)?;

    if !user.can_access(&lesson).await? {
        session.put("intended_lesson_id", lesson.id);

        return Ok(redirect!(pricing::show).into_response());
    }

    lesson.load(Lesson::topic).await?;
    let sentences = lesson.sentences().order_by(Sentence::position).get().await?;
    let attempt = Attempt::in_progress(&user, &lesson).first().await?;
    let recordings = match &attempt {
        Some(attempt) => attempt.recordings().order_by(Recording::updated_at).get().await?,
        None => Vec::new(),
    };

    Ok(inertia::render(
        "Lessons/Show",
        props! {
            topic => TopicTag::from(&*lesson.topic),
            has_audio => lesson.audio_path.is_some(),
            lesson => lesson.without_relations(),
            sentences,
            attempt_id => attempt.map(|attempt| attempt.id),
            recordings,
        },
    )
    .into_response())
}
