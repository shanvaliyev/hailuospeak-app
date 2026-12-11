use laravel::inertia;
use laravel::model::update;
use laravel::prelude::*;

use crate::models::{Lesson, LessonStatus, Topic};

/// Takes every live lesson of the topic back to draft.
pub async fn destroy(topic: Topic) -> laravel::Result<Redirect> {
    let unpublished = update!(Lesson::query().filter(Lesson::topic_id.eq(topic.id)).filter(Lesson::is_published()) {
        status: LessonStatus::Draft
    })
    .await?;

    let lessons = if unpublished == 1 { "lesson" } else { "lessons" };
    inertia::flash(
        "toast",
        format!("{unpublished} {lessons} in “{}” moved to draft.", topic.name),
    )?;

    Ok(Redirect::back())
}
