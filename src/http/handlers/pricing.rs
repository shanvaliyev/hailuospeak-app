use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::models::{Plan, User};

pub async fn show(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    Ok(inertia::render(
        "Pricing/Show",
        props! {
            plans => Plan::ALL.map(Plan::summary),
            access_expires_at => user.access_expires_at.filter(|_| user.has_active_access()),
            free_lessons_used => user.free_lesson_ids().await?.len(),
            free_lesson_limit => User::FREE_LESSON_LIMIT,
        },
    ))
}
