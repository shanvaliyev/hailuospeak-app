use hmac::{Hmac, KeyInit, Mac};
use laravel::prelude::*;
use laravel::{cache, sms};
use sha2::Sha256;

use crate::config::services::AliyunSms;
use crate::services::aliyun_sms::Aliyun;

const LIFETIME_MINUTES: i64 = 10;

/// Texts a fresh six-digit sign-in code to a mainland China mobile number.
///
/// Only a keyed digest of the code is kept, so a leaked cache can't be used to sign in. The code
/// is returned for local development, where no phone receives it.
pub async fn send(phone_number: &str) -> laravel::Result<String> {
    let code = format!("{:06}", rand::random_range(0..1_000_000));

    cache::put(
        &cache_key(phone_number),
        digest(phone_number, &code),
        LIFETIME_MINUTES.minutes(),
    )
    .await?;

    let config = laravel::config();
    match Aliyun::from_config(config.section::<AliyunSms>()) {
        Some(aliyun) => aliyun.send_code(phone_number, &code).await?,
        None => {
            let message = format!("Your hailuospeak code is {code}. It expires in {LIFETIME_MINUTES} minutes.");
            sms::to(format!("+86{phone_number}")).send(message).await?;
        }
    }

    Ok(code)
}

/// Checks a code and uses it up when it matches, so it can't sign anyone in twice.
pub async fn redeem(phone_number: &str, code: &str) -> laravel::Result<bool> {
    let key = cache_key(phone_number);
    let Some(expected) = cache::get::<String>(&key).await? else {
        return Ok(false);
    };

    let Ok(expected) = hex::decode(expected) else {
        return Ok(false);
    };
    if mac(phone_number, code).verify_slice(&expected).is_err() {
        return Ok(false);
    }

    cache::forget(&key).await?;

    Ok(true)
}

fn cache_key(phone_number: &str) -> String {
    format!("sign-in-code:{phone_number}")
}

fn digest(phone_number: &str, code: &str) -> String {
    hex::encode(mac(phone_number, code).finalize().into_bytes())
}

fn mac(phone_number: &str, code: &str) -> Hmac<Sha256> {
    let config = laravel::config();
    let key = config.app.key.as_deref().unwrap_or_default();

    let mut mac = Hmac::<Sha256>::new_from_slice(key.as_bytes()).expect("HMAC accepts any key");
    mac.update(format!("{phone_number}:{code}").as_bytes());

    mac
}
