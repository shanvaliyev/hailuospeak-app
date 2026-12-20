use laravel::db;
use laravel::model::update;
use laravel::prelude::*;

use crate::models::{Payment, PaymentStatus, User};
use crate::support::TIME_ZONE;

/// Marks a payment paid and extends the buyer's access.
///
/// Buying again while access is still active stacks the new months onto the current expiry.
pub async fn complete(mut payment: Payment, trade_no: &str) -> laravel::Result<()> {
    if payment.status == PaymentStatus::Paid {
        return Ok(());
    }

    db::transaction(async |_| {
        let mut user = User::find_or_fail(payment.user_id).await?;
        let now = laravel::now().timestamp();
        let starts_from = user
            .access_expires_at
            .filter(|expires_at| *expires_at > now)
            .unwrap_or(now);
        let expires_at = starts_from
            .in_tz(TIME_ZONE)?
            .plus(i64::from(payment.plan.months()).months())
            .timestamp();

        update!(payment {
            status: PaymentStatus::Paid,
            trade_no: trade_no,
            paid_at: now
        })
        .await?;
        update!(user {
            access_expires_at: expires_at
        })
        .await?;

        Ok(())
    })
    .await
}
