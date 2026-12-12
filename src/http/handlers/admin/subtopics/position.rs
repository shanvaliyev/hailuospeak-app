use laravel::model::update;
use laravel::prelude::*;

use crate::http::handlers::admin::{NewPosition, reordered};
use crate::models::Subtopic;

/// Moves a subtopic within its topic.
pub async fn update(subtopic: Subtopic, Valid(input): Valid<NewPosition>) -> laravel::Result<Redirect> {
    let ids = Subtopic::query()
        .filter(Subtopic::topic_id.eq(subtopic.topic_id))
        .order_by(Subtopic::position)
        .order_by(Subtopic::id)
        .pluck(Subtopic::id)
        .await?;

    for (index, id) in reordered(ids, subtopic.id, input.position).into_iter().enumerate() {
        update!(Subtopic::query().filter(Subtopic::id.eq(id)) { position: index as i32 + 1 }).await?;
    }

    Ok(Redirect::back())
}
