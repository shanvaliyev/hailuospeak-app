use laravel::auth::{Access, policy};
use laravel::db::Builder;
use laravel::model::{BelongsTo, HasMany, model};
use laravel::time::Timestamp;

use crate::models::{Lesson, Recording, User};

#[model]
pub struct Attempt {
    pub id: i64,
    pub user_id: i64,
    pub lesson_id: i64,
    pub started_at: Timestamp,
    pub completed_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub user: BelongsTo<User>,
    #[belongs_to]
    pub lesson: BelongsTo<Lesson>,
    #[has_many]
    pub recordings: HasMany<Recording>,
}

impl Attempt {
    /// The learner's unfinished attempt at a lesson. There is at most one.
    pub fn in_progress(user: &User, lesson: &Lesson) -> Builder<Attempt> {
        Attempt::query()
            .filter(Attempt::user_id.eq(user.id) & Attempt::lesson_id.eq(lesson.id) & Attempt::completed_at.is_null())
    }
}

pub struct AttemptPolicy;

#[policy]
impl AttemptPolicy {
    /// An attempt and its recordings belong to the learner who made them.
    pub fn manage(user: &User, attempt: &Attempt) -> Access {
        if user.id == attempt.user_id {
            Access::allow()
        } else {
            Access::deny_as_not_found()
        }
    }
}
