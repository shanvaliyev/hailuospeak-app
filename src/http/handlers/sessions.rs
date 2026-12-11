pub mod codes;

use laravel::auth::Auth;
use laravel::inertia::{self, Inertia, Page, props};
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::invalid;

use crate::http::handlers::{home, onboarding};
use crate::models::User;
use crate::services::sign_in_codes;

/// Where the session keeps the number a code was sent to, between the two login steps.
pub const PHONE_NUMBER: &str = "sign_in.phone_number";

/// Where the session keeps a number that proved itself but has no account yet, until onboarding creates one.
pub const VERIFIED_PHONE_NUMBER: &str = "sign_in.verified_phone_number";

#[laravel::input]
#[validate(anyone)]
pub struct SignIn {
    #[validate(required, digits(6))]
    pub code: String,
}

#[laravel::auth::page(login)]
pub async fn create(session: Session) -> Page {
    let phone_number: Option<String> = session.get(PHONE_NUMBER);

    inertia::render("Auth/Login", props! { phone_number })
}

/// Signs in with the texted code. A number we haven't seen before goes to onboarding, which creates its account.
pub async fn store(auth: Auth<User>, session: Session, Valid(input): Valid<SignIn>) -> laravel::Result<Redirect> {
    let Some(phone_number) = session.get::<String>(PHONE_NUMBER) else {
        invalid!(code => "Ask for a new code first.");
    };

    let attempts = format!("sign-in:{phone_number}");
    let limit = Limit::per(10, 10.minutes());
    if rate_limit::check(&attempts, limit).await?.is_err() {
        invalid!(code => "Too many attempts. Please try again in a few minutes.");
    }
    if !sign_in_codes::redeem(&phone_number, &input.code).await? {
        rate_limit::hit(&attempts, limit).await?;
        invalid!(code => "That code isn't right, or it has expired.");
    }
    rate_limit::clear(&attempts).await?;

    session.forget(PHONE_NUMBER);

    let Some(user) = User::query()
        .filter(User::phone_number.eq(&phone_number))
        .first()
        .await?
    else {
        session.put(VERIFIED_PHONE_NUMBER, &phone_number);

        return Ok(redirect!(onboarding::show));
    };
    auth.login(&user).remember(true).await?;

    Ok(Redirect::intended(home::show, ()))
}

pub async fn destroy(auth: Auth<User>, inertia: Inertia) -> laravel::Result<Redirect> {
    auth.logout().await?;
    inertia.clear_history();

    Ok(redirect!(home::show))
}
