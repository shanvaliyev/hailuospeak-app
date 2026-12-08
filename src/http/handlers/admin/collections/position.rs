use laravel::model::update;
use laravel::prelude::*;

use crate::http::handlers::admin::{NewPosition, reordered};
use crate::models::Collection;

pub async fn update(collection: Collection, Valid(input): Valid<NewPosition>) -> laravel::Result<Redirect> {
    let ids = Collection::query()
        .order_by(Collection::position)
        .order_by(Collection::id)
        .pluck(Collection::id)
        .await?;

    for (index, id) in reordered(ids, collection.id, input.position).into_iter().enumerate() {
        update!(Collection::query().filter(Collection::id.eq(id)) { position: index as i32 + 1 }).await?;
    }

    Ok(Redirect::back())
}
