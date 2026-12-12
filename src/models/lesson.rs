use laravel::db::{Builder, Condition, Json};
use laravel::model::{BelongsTo, BelongsToMany, HasMany, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{Attempt, Collection, Sentence, Subtopic, Topic, User};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Difficulty {
    A1,
    A2,
    B1,
    B2,
    C1,
    C2,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum LessonStatus {
    Draft,
    Published,
}

#[model]
pub struct Lesson {
    pub id: i64,
    pub topic_id: i64,
    pub subtopic_id: i64,
    pub title: String,
    pub chinese_title: Option<String>,
    pub description: Option<String>,
    pub difficulty: Difficulty,
    pub duration_minutes: Option<i32>,
    #[default]
    pub sentence_count: i32,
    #[default]
    pub tags: Json<Vec<String>>,
    #[default]
    pub highlighted: bool,
    #[default]
    pub status: LessonStatus,
    pub position: i32,
    #[serde(skip)]
    pub audio_path: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub topic: BelongsTo<Topic>,
    #[belongs_to]
    pub subtopic: BelongsTo<Subtopic>,
    #[has_many]
    pub sentences: HasMany<Sentence>,
    #[has_many]
    pub attempts: HasMany<Attempt>,
    #[belongs_to_many]
    pub collections: BelongsToMany<Collection>,
}

impl Lesson {
    pub fn is_published() -> Condition {
        Lesson::status.eq(LessonStatus::Published)
    }

    /// Drafts are only visible to the admins who edit them.
    pub fn is_visible_to(&self, user: &User) -> bool {
        self.status == LessonStatus::Published || user.is_admin()
    }

    /// Loads what lesson lists show: the topic, the collections it is in, and the opening sentence.
    pub fn for_cards(query: Builder<Lesson>) -> Builder<Lesson> {
        query.with((
            Lesson::topic,
            Lesson::collections.query(|collections| collections.order_by(Collection::position)),
            Lesson::sentences.query(|sentences| sentences.filter(Sentence::position.eq(1))),
        ))
    }
}
