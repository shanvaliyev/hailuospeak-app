use hmac::{Hmac, KeyInit, Mac};
use laravel::http::client;
use laravel::prelude::*;
use serde::Deserialize;
use serde_json::json;
use sha2::{Digest, Sha256};

use crate::config::services::AliyunSms;

const HOST: &str = "dysmsapi.aliyuncs.com";
const ALGORITHM: &str = "ACS3-HMAC-SHA256";

pub struct Aliyun<'a> {
    access_key_id: &'a str,
    access_key_secret: &'a str,
    sign_name: &'a str,
    template_code: &'a str,
}

#[derive(Deserialize)]
#[serde(rename_all = "PascalCase")]
struct Reply {
    code: Option<String>,
    message: Option<String>,
}

impl<'a> Aliyun<'a> {
    /// The client, when every Aliyun credential is set.
    pub fn from_config(config: &'a AliyunSms) -> Option<Self> {
        Some(Self {
            access_key_id: config.access_key_id.as_deref()?,
            access_key_secret: config.access_key_secret.as_deref()?,
            sign_name: config.sign_name.as_deref()?,
            template_code: config.template_code.as_deref()?,
        })
    }

    pub async fn send_code(&self, phone_number: &str, code: &str) -> laravel::Result<()> {
        let template_param = json!({ "code": code }).to_string();
        let query = canonical_query([
            ("PhoneNumbers", phone_number),
            ("SignName", self.sign_name),
            ("TemplateCode", self.template_code),
            ("TemplateParam", &template_param),
        ]);

        let body_hash = hex::encode(Sha256::digest(b""));
        let date = laravel::now().format("%Y-%m-%dT%H:%M:%SZ");
        let nonce = laravel::str::uuid().to_string();
        let headers = [
            ("host", HOST),
            ("x-acs-action", "SendSms"),
            ("x-acs-content-sha256", body_hash.as_str()),
            ("x-acs-date", date.as_str()),
            ("x-acs-signature-nonce", nonce.as_str()),
            ("x-acs-version", "2017-05-25"),
        ];
        let authorization = self.authorization(&query, &headers, &body_hash);

        let reply: Reply = client::post(format!("https://{HOST}/?{query}"))
            .headers(headers)
            .header("authorization", authorization)
            .timeout(5.seconds())
            .await?
            .json()?;

        if reply.code.as_deref() != Some("OK") {
            laravel::abort!(
                502,
                "Aliyun SMS failed with {}: {}",
                reply.code.unwrap_or_default(),
                reply.message.unwrap_or_default()
            );
        }

        Ok(())
    }

    /// Signs the request the way Aliyun's V3 signature expects: headers sorted and listed by name.
    fn authorization(&self, query: &str, headers: &[(&str, &str)], body_hash: &str) -> String {
        let signed_headers = headers.iter().map(|(name, _)| *name).collect::<Vec<_>>().join(";");
        let canonical_headers: String = headers
            .iter()
            .map(|(name, value)| format!("{name}:{value}\n"))
            .collect();
        let canonical_request = format!("POST\n/\n{query}\n{canonical_headers}\n{signed_headers}\n{body_hash}");
        let string_to_sign = format!("{ALGORITHM}\n{}", hex::encode(Sha256::digest(canonical_request)));

        let mut mac = Hmac::<Sha256>::new_from_slice(self.access_key_secret.as_bytes()).expect("HMAC accepts any key");
        mac.update(string_to_sign.as_bytes());
        let signature = hex::encode(mac.finalize().into_bytes());

        format!(
            "{ALGORITHM} Credential={},SignedHeaders={signed_headers},Signature={signature}",
            self.access_key_id
        )
    }
}

fn canonical_query<const N: usize>(mut params: [(&str, &str); N]) -> String {
    params.sort();

    params
        .iter()
        .map(|(name, value)| format!("{}={}", percent_encode(name), percent_encode(value)))
        .collect::<Vec<_>>()
        .join("&")
}

// Aliyun signs query strings with RFC 3986 percent encoding, not form encoding...
fn percent_encode(value: &str) -> String {
    value
        .bytes()
        .map(|byte| match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => (byte as char).to_string(),
            _ => format!("%{byte:02X}"),
        })
        .collect()
}
