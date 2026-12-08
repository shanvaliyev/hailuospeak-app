use std::collections::BTreeMap;

use laravel::prelude::*;
use serde_json::{Map, Value};

use crate::actions;
use crate::models::Payment;
use crate::services::alipay::Alipay;

/// Alipay's server-to-server confirmation. Alipay retries until it reads `success`.
pub async fn store(payment: Payment, request: Request) -> laravel::Result<&'static str> {
    let fields: Map<String, Value> = request.parse()?;
    let notification: BTreeMap<String, String> = fields
        .into_iter()
        .filter_map(|(name, value)| Some((name, value.as_str()?.to_owned())))
        .collect();

    let Some(alipay) = Alipay::from_config()? else {
        return Ok("failure");
    };
    let is_for_this_payment = notification.get("out_trade_no") == Some(&payment.out_trade_no);
    let Some(trade_no) = notification.get("trade_no").filter(|_| is_for_this_payment) else {
        return Ok("failure");
    };
    if !alipay.confirms(&notification, &payment) {
        return Ok("failure");
    }

    actions::payments::complete(payment, trade_no).await?;

    Ok("success")
}
