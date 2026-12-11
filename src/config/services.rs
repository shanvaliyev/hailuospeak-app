use laravel::config::Section;

/// The speech model that hears a learner's recording comes from Hugging Face, fetched by `speech:install`.
#[derive(Debug, Clone, Section)]
pub struct Speech {
    /// Mainland China can't reach huggingface.co. A mirror like https://hf-mirror.com serves the same paths.
    #[env("HF_ENDPOINT", default = "https://huggingface.co")]
    pub hugging_face: String,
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
