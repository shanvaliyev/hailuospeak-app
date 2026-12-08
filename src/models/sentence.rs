use laravel::db::Json;
use laravel::model::{BelongsTo, model};
use laravel::time::Timestamp;

use crate::models::Lesson;

#[model]
pub struct Sentence {
    pub id: i64,
    pub lesson_id: i64,
    pub position: i32,
    pub english_text: String,
    pub chinese_text: Option<String>,
    #[default]
    pub featured_words: Json<Vec<String>>,
    pub speaker_name: Option<String>,
    pub start_seconds: Option<f64>,
    pub end_seconds: Option<f64>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub lesson: BelongsTo<Lesson>,
}
