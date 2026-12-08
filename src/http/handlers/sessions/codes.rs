use laravel::inertia;
use laravel::prelude::*;
use laravel::rate_limit::{self, Limit};
use laravel::validation::invalid;

use crate::http::handlers::sessions::{self, PHONE_NUMBER};
use crate::services::sign_in_codes;

#[laravel::input]
#[validate(anyone)]
pub struct CodeRequest {
    #[validate(
        required,
        regex(r"\A1[3-9][0-9]{9}\z").message("Enter an 11-digit mainland China mobile number."),
        label = "mobile number"
    )]
    pub phone_number: String,
    #[validate(accepted)]
    #[serde(default)]
    pub agreed: bool,
}

/// Texts a sign-in code, at most one every 30 seconds per number.
pub async fn store(session: Session, Valid(input): Valid<CodeRequest>) -> laravel::Result<Redirect> {
    let key = format!("sign-in-code:{}", input.phone_number);
    if rate_limit::attempt(&key, Limit::per(1, 30.seconds())).await?.is_err() {
        invalid!(phone_number => "Please wait a moment before asking for another code.");
    }

    let code = match sign_in_codes::send(&input.phone_number).await {
        Ok(code) => code,
        Err(error) => {
            laravel::report(error);
            invalid!(phone_number => "We couldn't send your code. Please try again in a moment.");
        }
    };

    // No phone receives the code on a developer's machine, so the login page shows it instead...
    let config = laravel::config();
    if config.app.env.is_local() && config.sms.default == "log" {
        inertia::flash("code", code)?;
    }

    session.put(PHONE_NUMBER, &input.phone_number);

    Ok(redirect!(sessions::create))
}

/// Forgets the number, so the learner can enter a different one.
pub async fn destroy(session: Session) -> Redirect {
    session.forget(PHONE_NUMBER);

    redirect!(sessions::create)
}
