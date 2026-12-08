use laravel::model::update;
use laravel::prelude::*;

use crate::http::handlers::admin::{NewPosition, reordered};
use crate::models::Lesson;

/// Moves a lesson within its topic.
pub async fn update(lesson: Lesson, Valid(input): Valid<NewPosition>) -> laravel::Result<Redirect> {
    let ids = Lesson::query()
        .filter(Lesson::topic_id.eq(lesson.topic_id))
        .order_by(Lesson::position)
        .order_by(Lesson::id)
        .pluck(Lesson::id)
        .await?;

    for (index, id) in reordered(ids, lesson.id, input.position).into_iter().enumerate() {
        update!(Lesson::query().filter(Lesson::id.eq(id)) { position: index as i32 + 1 }).await?;
    }

    Ok(Redirect::back())
}
