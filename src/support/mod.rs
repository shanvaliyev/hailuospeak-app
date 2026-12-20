pub mod activity;
pub mod audio;
pub mod catalog;
pub mod scoring;

/// UTC+08:00 for practice days and payments. IANA's Etc/GMT names reverse the sign.
pub(crate) const TIME_ZONE: &str = "Etc/GMT-8";
