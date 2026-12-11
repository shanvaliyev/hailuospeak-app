use laravel::auth::Auth;
use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::http::handlers::home;
use crate::http::handlers::sessions::{self, VERIFIED_PHONE_NUMBER};
use crate::models::{Level, User};

#[laravel::input(fills = User)]
#[validate(anyone)]
pub struct Introduction {
    #[validate(required.message("Tell us what to call you."), max_length(40))]
    pub name: String,
    pub level: Level,
}

/// The two questions a new number answers before it has an account: what to call the learner, and how good
/// their English is today.
pub async fn show(session: Session) -> Response {
    if !session.has(VERIFIED_PHONE_NUMBER) {
        return redirect!(sessions::create).into_response();
    }

    inertia::render("Onboarding/Show", props! {}).into_response()
}

/// Creates the learner's account and signs them in.
pub async fn store(auth: Auth<User>, session: Session, Valid(input): Valid<Introduction>) -> laravel::Result<Redirect> {
    let Some(phone_number) = session.get::<String>(VERIFIED_PHONE_NUMBER) else {
        return Ok(redirect!(sessions::create));
    };

    let user = User::first_or_create(User::phone_number.eq(&phone_number), input).await?;
    auth.login(&user).remember(true).await?;
    session.forget(VERIFIED_PHONE_NUMBER);

    Ok(Redirect::intended(home::show, ()))
}
