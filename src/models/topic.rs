use laravel::model::{HasMany, model};
use laravel::time::Timestamp;

use crate::models::{Lesson, Subtopic};

#[model]
pub struct Topic {
    pub id: i64,
    pub name: String,
    pub description: Option<String>,
    #[default]
    pub icon: String,
    #[default]
    pub tint: String,
    pub position: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_many]
    pub subtopics: HasMany<Subtopic>,
    #[has_many]
    pub lessons: HasMany<Lesson>,
}
