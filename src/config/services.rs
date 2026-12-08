use laravel::config::Section;

/// The speech service that turns a learner's recording into scored words.
#[derive(Debug, Clone, Section)]
pub struct Speech {
    #[env("TRANSCRIBE_URL", default = "http://127.0.0.1:8001/transcribe")]
    pub transcribe_url: String,
}

/// Aliyun SMS delivers sign-in codes in mainland China. Without it, codes go through `laravel::sms`.
#[derive(Debug, Clone, Section)]
pub struct AliyunSms {
    #[env("ALIYUN_ACCESS_KEY_ID")]
    pub access_key_id: Option<String>,
    #[env("ALIYUN_ACCESS_KEY_SECRET")]
    pub access_key_secret: Option<String>,
    #[env("ALIYUN_SMS_SIGN_NAME")]
    pub sign_name: Option<String>,
    #[env("ALIYUN_SMS_TEMPLATE_CODE")]
    pub template_code: Option<String>,
}

#[derive(Debug, Clone, Section)]
pub struct Alipay {
    #[env("ALIPAY_APP_ID")]
    pub app_id: Option<String>,
    #[env("ALIPAY_APP_PRIVATE_KEY")]
    pub app_private_key: Option<String>,
    #[env("ALIPAY_PUBLIC_KEY")]
    pub alipay_public_key: Option<String>,
    #[env("ALIPAY_SELLER_ID")]
    pub seller_id: Option<String>,
    #[env("ALIPAY_GATEWAY", default = "https://openapi.alipay.com/gateway.do")]
    pub gateway: String,
}
