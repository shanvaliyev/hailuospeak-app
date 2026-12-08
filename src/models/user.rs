use laravel::auth::{Authenticatable, RememberToken};
use laravel::hash::PasswordHash;
use laravel::model::{HasMany, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{Attempt, Lesson, Payment};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Role {
    Learner,
    Admin,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Level {
    Beginner,
    Intermediate,
    Advanced,
}

#[model]
#[derive(Authenticatable)]
pub struct User {
    pub id: i64,
    #[auth(username)]
    pub phone_number: String,
    pub name: Option<String>,
    #[default]
    pub role: Role,
    pub level: Option<Level>,
    pub access_expires_at: Option<Timestamp>,
    #[serde(skip)]
    pub password: Option<PasswordHash>,
    #[serde(skip)]
    pub remember_token: Option<RememberToken>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_many]
    pub attempts: HasMany<Attempt>,
    #[has_many]
    pub payments: HasMany<Payment>,
}

impl User {
    pub const FREE_LESSON_LIMIT: usize = 3;

    pub fn is_admin(&self) -> bool {
        self.role == Role::Admin
    }

    /// The phone number with its middle digits hidden, as in `138 **** 8000`.
    pub fn masked_phone_number(&self) -> String {
        let digits = &self.phone_number;
        if digits.len() < 7 || !digits.is_ascii() {
            return digits.clone();
        }

        format!("{} **** {}", &digits[..3], &digits[digits.len() - 4..])
    }

    pub fn has_active_access(&self) -> bool {
        self.access_expires_at
            .is_some_and(|expires_at| expires_at > laravel::now().timestamp())
    }

    /// Free learners keep the first few lessons they open; any other lesson needs a paid plan.
    pub async fn can_access(&self, lesson: &Lesson) -> laravel::Result<bool> {
        if self.is_admin() || self.has_active_access() {
            return Ok(true);
        }

        let free = self.free_lesson_ids().await?;

        Ok(free.len() < Self::FREE_LESSON_LIMIT || free.contains(&lesson.id))
    }

    pub async fn free_lesson_ids(&self) -> laravel::Result<Vec<i64>> {
        let started = self
            .attempts()
            .order_by(Attempt::started_at)
            .pluck(Attempt::lesson_id)
            .await?;

        let mut free = Vec::new();
        for lesson_id in started {
            if !free.contains(&lesson_id) {
                free.push(lesson_id);
            }
        }
        free.truncate(Self::FREE_LESSON_LIMIT);

        Ok(free)
    }
}
