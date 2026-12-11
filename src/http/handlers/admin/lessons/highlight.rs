use laravel::inertia;
use laravel::model::update;
use laravel::prelude::*;

use crate::models::Lesson;

/// Highlighted lessons are the ones the home page lists as trending.
pub async fn store(mut lesson: Lesson) -> laravel::Result<Redirect> {
    update!(lesson { highlighted: true }).await?;

    inertia::flash("toast", format!("“{}” added to the home highlights.", lesson.title))?;

    Ok(Redirect::back())
}

pub async fn destroy(mut lesson: Lesson) -> laravel::Result<Redirect> {
    update!(lesson { highlighted: false }).await?;

    inertia::flash("toast", format!("“{}” removed from the home highlights.", lesson.title))?;

    Ok(Redirect::back())
}
