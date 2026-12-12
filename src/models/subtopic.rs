use laravel::model::{BelongsTo, HasMany, model};
use laravel::time::Timestamp;

use crate::models::{Lesson, Topic};

/// A named shelf inside a topic. Every lesson sits on one, and it is always one of its own topic's.
#[model]
pub struct Subtopic {
    pub id: i64,
    pub topic_id: i64,
    pub name: String,
    pub position: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub topic: BelongsTo<Topic>,
    #[has_many]
    pub lessons: HasMany<Lesson>,
}
