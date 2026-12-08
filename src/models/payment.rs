use laravel::model::{BelongsTo, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

use crate::models::User;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Plan {
    Monthly,
    Quarterly,
    Yearly,
}

impl Plan {
    pub const ALL: [Plan; 3] = [Plan::Monthly, Plan::Quarterly, Plan::Yearly];

    pub fn amount_cents(self) -> i32 {
        match self {
            Plan::Monthly => 3_900,
            Plan::Quarterly => 8_900,
            Plan::Yearly => 19_900,
        }
    }

    pub fn months(self) -> i32 {
        match self {
            Plan::Monthly => 1,
            Plan::Quarterly => 3,
            Plan::Yearly => 12,
        }
    }

    /// The plan as pricing pages show it.
    pub fn summary(self) -> Value {
        json!({ "key": self, "name": self.name(), "amount_cents": self.amount_cents(), "months": self.months() })
    }

    pub fn name(self) -> &'static str {
        match self {
            Plan::Monthly => "月卡",
            Plan::Quarterly => "季卡",
            Plan::Yearly => "年卡",
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum PaymentStatus {
    Pending,
    Paid,
}

#[model]
pub struct Payment {
    pub id: i64,
    pub user_id: i64,
    pub plan: Plan,
    pub amount_cents: i32,
    #[default]
    pub status: PaymentStatus,
    pub out_trade_no: String,
    pub trade_no: Option<String>,
    pub paid_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub user: BelongsTo<User>,
}

impl Payment {
    /// The amount in yuan, formatted the way Alipay signs and echoes it.
    pub fn total_amount(&self) -> String {
        format!("{}.{:02}", self.amount_cents / 100, self.amount_cents % 100)
    }
}
