use std::collections::HashMap;

use laravel::db;
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::Serialize;

use crate::models::{Attempt, Collection, Difficulty, Lesson, Recording, Sentence, Topic, User};

/// What a learner has done with a lesson, as lesson lists show it.
#[derive(Clone, Copy, Debug, Serialize)]
#[serde(tag = "status", rename_all = "snake_case")]
pub enum LessonProgress {
    New,
    InProgress { recorded: i32 },
    Done { score: Option<i32> },
}

/// One learner's view of the catalog: their progress in each lesson and which lessons they may open.
#[derive(Default)]
pub struct Learner {
    progress: HashMap<i64, LessonProgress>,
    free_lesson_ids: Option<Vec<i64>>,
}

#[derive(db::FromRow)]
struct ProgressRow {
    lesson_id: i64,
    best_score: Option<i32>,
    is_done: bool,
    recorded: Option<i32>,
}

impl Learner {
    /// Guests have no progress and see nothing locked: opening a lesson asks them to log in.
    pub async fn of(user: Option<&User>) -> laravel::Result<Self> {
        let Some(user) = user else {
            return Ok(Self::default());
        };

        let user_id = user.id;
        let rows = db::query!(
            "SELECT a.lesson_id,
                    MAX(r.score) FILTER (WHERE a.completed_at IS NOT NULL) AS best_score,
                    BOOL_OR(a.completed_at IS NOT NULL) AS is_done,
                    MAX(r.recorded) FILTER (WHERE a.completed_at IS NULL) AS recorded
             FROM attempts a
             LEFT JOIN LATERAL (
                 SELECT ROUND(AVG(score))::int AS score, COUNT(*)::int AS recorded
                 FROM recordings
                 WHERE attempt_id = a.id
             ) r ON true
             WHERE a.user_id = {user_id}
             GROUP BY a.lesson_id"
        )
        .select_as::<ProgressRow>()
        .await?;

        let progress = rows
            .into_iter()
            .map(|row| {
                let progress = match row.recorded {
                    Some(recorded) if recorded > 0 => LessonProgress::InProgress { recorded },
                    _ if row.is_done => LessonProgress::Done { score: row.best_score },
                    _ => LessonProgress::New,
                };
                (row.lesson_id, progress)
            })
            .collect();

        let has_full_access = user.is_admin() || user.has_active_access();
        let free_lesson_ids = if has_full_access {
            None
        } else {
            Some(user.free_lesson_ids().await?)
        };

        Ok(Self {
            progress,
            free_lesson_ids,
        })
    }

    pub fn progress(&self, lesson: &Lesson) -> LessonProgress {
        self.progress.get(&lesson.id).copied().unwrap_or(LessonProgress::New)
    }

    pub fn is_locked(&self, lesson: &Lesson) -> bool {
        self.free_lesson_ids
            .as_ref()
            .is_some_and(|free| free.len() >= User::FREE_LESSON_LIMIT && !free.contains(&lesson.id))
    }
}

#[derive(Serialize)]
pub struct TopicTag {
    pub id: i64,
    pub name: String,
    pub icon: String,
    pub tint: String,
}

impl From<&Topic> for TopicTag {
    fn from(topic: &Topic) -> Self {
        Self {
            id: topic.id,
            name: topic.name.clone(),
            icon: topic.icon.clone(),
            tint: topic.tint.clone(),
        }
    }
}

/// A collection a lesson is in, named on the lesson's row.
#[derive(Serialize)]
pub struct CollectionTag {
    pub id: i64,
    pub name: String,
}

/// A lesson as lists show it. Build it from lessons loaded with `Lesson::for_cards`.
#[derive(Serialize)]
pub struct LessonCard {
    pub id: i64,
    pub title: String,
    pub chinese_title: Option<String>,
    pub difficulty: Difficulty,
    pub duration_minutes: Option<i32>,
    pub sentence_count: i32,
    pub topic: TopicTag,
    pub subtopic_id: i64,
    pub tags: Vec<String>,
    pub collections: Vec<CollectionTag>,
    pub preview: Option<String>,
    pub progress: LessonProgress,
    pub is_locked: bool,
    pub added_at: Timestamp,
}

impl LessonCard {
    pub fn new(lesson: &Lesson, learner: &Learner) -> Self {
        Self {
            id: lesson.id,
            title: lesson.title.clone(),
            chinese_title: lesson.chinese_title.clone(),
            difficulty: lesson.difficulty,
            duration_minutes: lesson.duration_minutes,
            sentence_count: lesson.sentence_count,
            topic: TopicTag::from(&*lesson.topic),
            subtopic_id: lesson.subtopic_id,
            tags: lesson.tags.0.clone(),
            collections: lesson
                .collections
                .iter()
                .map(|collection| CollectionTag {
                    id: collection.id,
                    name: collection.name.clone(),
                })
                .collect(),
            preview: lesson.sentences.first().map(|sentence| sentence.english_text.clone()),
            progress: learner.progress(lesson),
            is_locked: learner.is_locked(lesson),
            added_at: lesson.created_at,
        }
    }

    pub fn list(lessons: &[Lesson], learner: &Learner) -> Vec<Self> {
        lessons.iter().map(|lesson| Self::new(lesson, learner)).collect()
    }
}

/// A collection as tiles and headers show it. Build it from `Collection::with_lessons`.
#[derive(Serialize)]
pub struct CollectionTile {
    pub id: i64,
    pub name: String,
    pub description: Option<String>,
    pub icon: String,
    pub tint: String,
    pub levels: Option<(Difficulty, Difficulty)>,
    pub lessons_count: usize,
    pub sentences_count: i32,
    pub minutes: i32,
    pub done_count: usize,
    pub average_score: Option<i32>,
}

impl CollectionTile {
    pub fn new(collection: &Collection, learner: &Learner) -> Self {
        let lessons: &[Lesson] = &collection.lessons;
        let scores: Vec<Option<i32>> = lessons
            .iter()
            .filter_map(|lesson| match learner.progress(lesson) {
                LessonProgress::Done { score } => Some(score),
                _ => None,
            })
            .collect();
        let scored: Vec<i32> = scores.iter().flatten().copied().collect();
        let topic = lessons.first().map(|lesson| &*lesson.topic);

        Self {
            id: collection.id,
            name: collection.name.clone(),
            description: collection.description.clone(),
            icon: topic.map_or("book", |topic| &topic.icon).to_owned(),
            tint: topic.map_or("blue", |topic| &topic.tint).to_owned(),
            levels: level_range(lessons),
            lessons_count: lessons.len(),
            sentences_count: lessons.iter().map(|lesson| lesson.sentence_count).sum(),
            minutes: lessons.iter().filter_map(|lesson| lesson.duration_minutes).sum(),
            done_count: scores.len(),
            average_score: average(&scored),
        }
    }
}

pub fn level_range(lessons: &[Lesson]) -> Option<(Difficulty, Difficulty)> {
    let easiest = lessons.iter().map(|lesson| lesson.difficulty).min()?;
    let hardest = lessons.iter().map(|lesson| lesson.difficulty).max()?;

    Some((easiest, hardest))
}

pub fn average(scores: &[i32]) -> Option<i32> {
    if scores.is_empty() {
        return None;
    }

    Some((scores.iter().sum::<i32>() as f64 / scores.len() as f64).round() as i32)
}

/// The lesson a learner left unfinished, and the sentence to pick it up at.
#[derive(Serialize)]
pub struct ResumeCard {
    pub lesson_id: i64,
    pub title: String,
    pub difficulty: Difficulty,
    pub topic: TopicTag,
    pub sentence_count: i32,
    pub recorded: usize,
    pub next_position: Option<i32>,
    pub next_sentence: Option<String>,
}

impl ResumeCard {
    /// The learner's most recent unfinished lesson with a take in it, optionally within one topic.
    pub async fn latest(user: &User, topic: Option<&Topic>) -> laravel::Result<Option<Self>> {
        let attempt = Attempt::query()
            .filter(Attempt::user_id.eq(user.id) & Attempt::completed_at.is_null())
            .has(Attempt::recordings)
            .when_some(topic, |query, topic| {
                query.has_where(Attempt::lesson, Lesson::topic_id.eq(topic.id))
            })
            .with(Attempt::lesson.with(Lesson::topic))
            .latest(Attempt::started_at)
            .first()
            .await?;
        let Some(attempt) = attempt else {
            return Ok(None);
        };

        let recorded = attempt.recordings().pluck(Recording::sentence_id).await?;
        let next = attempt
            .lesson
            .sentences()
            .filter(Sentence::id.is_not_in(recorded.clone()))
            .order_by(Sentence::position)
            .first()
            .await?;

        Ok(Some(Self {
            lesson_id: attempt.lesson.id,
            title: attempt.lesson.title.clone(),
            difficulty: attempt.lesson.difficulty,
            topic: TopicTag::from(&*attempt.lesson.topic),
            sentence_count: attempt.lesson.sentence_count,
            recorded: recorded.len(),
            next_position: next.as_ref().map(|sentence| sentence.position),
            next_sentence: next.map(|sentence| sentence.english_text),
        }))
    }
}
