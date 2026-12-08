use laravel::model::update;
use laravel::prelude::*;

use crate::http::handlers::admin::{NewPosition, reordered};
use crate::models::Topic;

pub async fn update(topic: Topic, Valid(input): Valid<NewPosition>) -> laravel::Result<Redirect> {
    let ids = Topic::query()
        .order_by(Topic::position)
        .order_by(Topic::id)
        .pluck(Topic::id)
        .await?;

    for (index, id) in reordered(ids, topic.id, input.position).into_iter().enumerate() {
        update!(Topic::query().filter(Topic::id.eq(id)) { position: index as i32 + 1 }).await?;
    }

    Ok(Redirect::back())
}
