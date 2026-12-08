use laravel::inertia::{self, Page, props};
use laravel::model::create;
use laravel::prelude::*;
use serde_json::json;

use crate::http::handlers::payments;
use crate::models::{Payment, PaymentStatus, Plan, User};
use crate::services::alipay::Alipay;

/// The order summary, with a signed form that sends the buyer to Alipay's cashier.
pub async fn show(Authenticated(user): Authenticated<User>, Params(plan): Params<Plan>) -> laravel::Result<Page> {
    let pending = user
        .payments()
        .filter(Payment::plan.eq(plan) & Payment::status.eq(PaymentStatus::Pending))
        .first()
        .await?;
    let payment = match pending {
        Some(payment) => payment,
        None => {
            let out_trade_no = format!(
                "hailuo_{}_{}",
                laravel::now().format("%Y%m%d%H%M%S"),
                laravel::str::random(8).to_lowercase()
            );

            create!(Payment {
                user: &user,
                plan,
                amount_cents: plan.amount_cents(),
                out_trade_no
            })
            .await?
        }
    };

    let alipay = match Alipay::from_config()? {
        Some(alipay) => {
            let return_url = route!(payments::show, &payment)?;
            let notify_url = route!(payments::notifications::store, &payment)?;
            let fields = alipay.checkout_fields(&payment, return_url, notify_url)?;

            Some(json!({ "gateway": alipay.gateway, "fields": fields }))
        }
        None => None,
    };

    Ok(inertia::render(
        "Checkout/Show",
        props! { plan => plan.summary(), alipay },
    ))
}
