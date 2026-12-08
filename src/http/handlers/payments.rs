pub mod notifications;

use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::http::handlers::{home, lessons};
use crate::models::{Payment, PaymentStatus, User};

/// Where Alipay sends the buyer's browser back to. Only Alipay's own notification marks a payment paid.
pub async fn show(
    Authenticated(user): Authenticated<User>,
    session: Session,
    payment: Payment,
) -> laravel::Result<Page> {
    laravel::abort_unless(payment.user_id == user.id, 404)?;

    let paid = payment.status == PaymentStatus::Paid;
    let intended_lesson_id: Option<i64> = if paid {
        session.pull("intended_lesson_id")
    } else {
        session.get("intended_lesson_id")
    };
    let continue_url = match intended_lesson_id {
        Some(lesson_id) => route!(lessons::show, lesson_id)?,
        None => route!(home::show)?,
    };

    Ok(inertia::render(
        "Payments/Show",
        props! {
            plan_name => payment.plan.name(),
            paid,
            access_expires_at => user.access_expires_at,
            continue_url,
        },
    ))
}
