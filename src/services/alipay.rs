use std::collections::BTreeMap;

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use laravel::prelude::*;
use rsa::pkcs1::DecodeRsaPrivateKey;
use rsa::pkcs8::{DecodePrivateKey, DecodePublicKey};
use rsa::sha2::Sha256;
use rsa::{PrivateKey, PublicKey};
use serde_json::json;

use crate::config::services;
use crate::models::Payment;
use crate::support::TIME_ZONE;

const PAID_STATUSES: [&str; 2] = ["TRADE_SUCCESS", "TRADE_FINISHED"];

/// Alipay's "pay on a web page" product, signed with RSA2.
pub struct Alipay {
    app_id: String,
    seller_id: String,
    pub gateway: String,
    private_key: PrivateKey,
    public_key: PublicKey,
}

impl Alipay {
    /// The client, or `None` while the Alipay credentials aren't all set.
    pub fn from_config() -> laravel::Result<Option<Self>> {
        let config = laravel::config();
        let config = config.section::<services::Alipay>();
        let (Some(app_id), Some(private_key), Some(public_key), Some(seller_id)) = (
            &config.app_id,
            &config.app_private_key,
            &config.alipay_public_key,
            &config.seller_id,
        ) else {
            return Ok(None);
        };

        let private_key = der(private_key)?;
        let private_key = PrivateKey::from_pkcs8_der(&private_key)
            .or_else(|_| PrivateKey::from_pkcs1_der(&private_key))
            .context("ALIPAY_APP_PRIVATE_KEY isn't a valid RSA private key")?;
        let public_key = PublicKey::from_public_key_der(&der(public_key)?)
            .context("ALIPAY_PUBLIC_KEY isn't a valid RSA public key")?;

        Ok(Some(Self {
            app_id: app_id.clone(),
            seller_id: seller_id.clone(),
            gateway: config.gateway.clone(),
            private_key,
            public_key,
        }))
    }

    /// The signed form fields that send the buyer to Alipay's cashier for this payment.
    pub fn checkout_fields(
        &self,
        payment: &Payment,
        return_url: String,
        notify_url: String,
    ) -> laravel::Result<BTreeMap<String, String>> {
        let months = payment.plan.months();
        let biz_content = json!({
            "product_code": "FAST_INSTANT_TRADE_PAY",
            "out_trade_no": payment.out_trade_no,
            "total_amount": payment.total_amount(),
            "subject": format!("海螺跟读 · {}", payment.plan.name()),
            "body": format!("解锁全部课程 · {months} 个月无限畅练"),
            "timeout_express": "10m",
        });

        let mut fields = BTreeMap::from(
            [
                ("app_id", self.app_id.clone()),
                ("method", "alipay.trade.page.pay".to_owned()),
                ("format", "JSON".to_owned()),
                ("charset", "utf-8".to_owned()),
                ("sign_type", "RSA2".to_owned()),
                (
                    "timestamp",
                    laravel::now().in_tz(TIME_ZONE)?.format("%Y-%m-%d %H:%M:%S"),
                ),
                ("version", "1.0".to_owned()),
                ("return_url", return_url),
                ("notify_url", notify_url),
                ("biz_content", biz_content.to_string()),
            ]
            .map(|(name, value)| (name.to_owned(), value)),
        );

        let signature = self
            .private_key
            .pkcs1v15_sign::<Sha256>(canonical(&fields).as_bytes())?;
        fields.insert("sign".to_owned(), STANDARD.encode(signature));

        Ok(fields)
    }

    /// Whether a notification really comes from Alipay and says this payment was paid in full.
    pub fn confirms(&self, notification: &BTreeMap<String, String>, payment: &Payment) -> bool {
        let field = |name: &str| notification.get(name).map(String::as_str);

        self.is_authentic(notification)
            && field("app_id") == Some(&self.app_id)
            && field("seller_id") == Some(&self.seller_id)
            && field("total_amount") == Some(&payment.total_amount())
            && field("trade_status").is_some_and(|status| PAID_STATUSES.contains(&status))
    }

    fn is_authentic(&self, notification: &BTreeMap<String, String>) -> bool {
        let Some(Ok(signature)) = notification.get("sign").map(|sign| STANDARD.decode(sign)) else {
            return false;
        };

        let mut signed = notification.clone();
        signed.remove("sign");
        signed.remove("sign_type");

        self.public_key
            .pkcs1v15_verify::<Sha256>(canonical(&signed).as_bytes(), &signature)
            .is_ok()
    }
}

fn canonical(fields: &BTreeMap<String, String>) -> String {
    fields
        .iter()
        .map(|(name, value)| format!("{name}={value}"))
        .collect::<Vec<_>>()
        .join("&")
}

/// Alipay hands out keys as bare base64, but pasted PEM files work too.
fn der(key: &str) -> laravel::Result<Vec<u8>> {
    let base64: String = key
        .lines()
        .filter(|line| !line.starts_with("-----"))
        .flat_map(|line| line.split_whitespace())
        .collect();

    STANDARD.decode(base64).context("An Alipay key isn't valid base64")
}
