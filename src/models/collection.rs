use laravel::db::Builder;
use laravel::model::{BelongsToMany, model};
use laravel::prelude::*;
use laravel::time::Timestamp;

use crate::models::Lesson;

#[model]
pub struct Collection {
    pub id: i64,
    pub name: String,
    pub description: Option<String>,
    pub position: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to_many]
    pub lessons: BelongsToMany<Lesson>,
}

impl Collection {
    /// Loads each collection's published lessons, in lesson order, ready for lesson cards.
    pub fn with_lessons(query: Builder<Collection>) -> Builder<Collection> {
        query.with(Collection::lessons.query(|lessons| {
            lessons
                .filter(Lesson::is_published())
                .order_by(Lesson::position)
                .order_by(Lesson::id)
                .scope(Lesson::for_cards)
        }))
    }
}
