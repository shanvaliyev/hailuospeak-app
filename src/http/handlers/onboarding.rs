use laravel::inertia::{self, Page, props};
use laravel::model::update;
use laravel::prelude::*;

use crate::http::handlers::home;
use crate::models::{Level, User};

#[laravel::input]
#[validate(authenticated)]
pub struct ChosenLevel {
    pub level: Level,
}

/// The one question new learners answer: how good their English is today.
pub async fn show(Authenticated(user): Authenticated<User>) -> Page {
    inertia::render("Onboarding/Show", props! { level => user.level })
}

pub async fn update(
    Authenticated(mut user): Authenticated<User>,
    Valid(input): Valid<ChosenLevel>,
) -> laravel::Result<Redirect> {
    update!(user { level: input.level }).await?;

    Ok(Redirect::intended(home::show, ()))
}
