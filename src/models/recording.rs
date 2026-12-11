use laravel::db::Json;
use laravel::model::{BelongsTo, model};
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{Attempt, Sentence};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum WordStatus {
    Correct,
    Weak,
    Wrong,
    Missed,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct WordScore {
    pub text: String,
    pub status: WordStatus,
    /// How clearly the word was heard, from 0 to 1. `None` for a word with nothing to pronounce, like "502".
    pub score: Option<f64>,
}

#[model]
pub struct Recording {
    pub id: i64,
    pub attempt_id: i64,
    pub sentence_id: i64,
    #[serde(skip)]
    pub audio_path: String,
    pub duration_ms: i32,
    pub score: Option<i32>,
    #[default]
    pub word_scores: Json<Vec<WordScore>>,
    pub created_at: Timestamp,
    /// When the learner recorded this take: recording the sentence again is the only update a row gets.
    pub updated_at: Timestamp,

    #[belongs_to]
    pub attempt: BelongsTo<Attempt>,
    #[belongs_to]
    pub sentence: BelongsTo<Sentence>,
}
