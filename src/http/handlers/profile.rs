use laravel::inertia::{self, Page, props};
use laravel::model::update;
use laravel::prelude::*;

use crate::models::{Level, User};

#[laravel::input(fills = User)]
#[validate(authenticated)]
pub struct EditProfile {
    #[validate(required.message("Tell us what to call you."), max_length(40))]
    pub name: String,
    pub level: Level,
}

pub async fn show(Authenticated(user): Authenticated<User>) -> laravel::Result<Page> {
    let free_lessons_used = user.free_lesson_ids().await?.len();

    Ok(inertia::render(
        "Profile/Show",
        props! {
            access_expires_at => user.access_expires_at.filter(|_| user.has_active_access()),
            member_since => user.created_at,
            free_lessons_used,
            free_lesson_limit => User::FREE_LESSON_LIMIT,
        },
    ))
}

pub async fn update(
    Authenticated(mut user): Authenticated<User>,
    Valid(input): Valid<EditProfile>,
) -> laravel::Result<Redirect> {
    update!(user { ..input }).await?;

    inertia::flash("toast", "Profile saved.")?;

    Ok(Redirect::back())
}
