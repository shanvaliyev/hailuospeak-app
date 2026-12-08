use laravel::model::update;
use laravel::prelude::*;

use crate::models::Lesson;

/// Highlighted lessons are the ones the home page lists as trending.
pub async fn store(mut lesson: Lesson) -> laravel::Result<Redirect> {
    update!(lesson { highlighted: true }).await?;

    Ok(Redirect::back())
}

pub async fn destroy(mut lesson: Lesson) -> laravel::Result<Redirect> {
    update!(lesson { highlighted: false }).await?;

    Ok(Redirect::back())
}
