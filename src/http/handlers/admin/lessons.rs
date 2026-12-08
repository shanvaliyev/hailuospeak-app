pub mod audio;
pub mod highlight;
pub mod position;
pub mod publication;

use std::collections::HashMap;

use laravel::db::{self, Json};
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::storage;
use laravel::validation::invalid;
use serde::Serialize;

use crate::models::{Difficulty, Lesson, Recording, Sentence, Topic};

#[laravel::input]
pub struct SentenceForm {
    pub id: Option<i64>,
    #[validate(required, max_length(500))]
    pub english_text: String,
    #[validate(max_length(500))]
    pub chinese_text: Option<String>,
    #[validate(max_length(40))]
    pub speaker_name: Option<String>,
    #[serde(default)]
    #[validate(max_items(10), each(required, max_length(40)))]
    pub featured_words: Vec<String>,
    #[validate(min_value(0.0))]
    pub start_seconds: Option<f64>,
    #[validate(min_value(0.0))]
    pub end_seconds: Option<f64>,
}

#[laravel::input]
#[validate(authenticated)]
pub struct LessonForm {
    #[validate(required, max_length(255))]
    pub title: String,
    #[validate(max_length(255))]
    pub chinese_title: Option<String>,
    #[validate(max_length(255))]
    pub description: Option<String>,
    #[validate(required, exists(Topic::id))]
    pub topic_id: i64,
    pub difficulty: Difficulty,
    #[validate(min_value(1), max_value(120))]
    pub duration_minutes: Option<i32>,
    #[serde(default)]
    #[validate(max_items(8), each(required, max_length(40)))]
    pub training_focus: Vec<String>,
    #[serde(default)]
    #[validate(max_items(200))]
    pub sentences: Vec<SentenceForm>,
}

/// A lesson as the admin list shows it.
#[derive(Serialize)]
struct Row<'a> {
    #[serde(flatten)]
    lesson: &'a Lesson,
    has_audio: bool,
}

pub async fn index() -> laravel::Result<Page> {
    let lessons = Lesson::query()
        .with_count(Lesson::attempts)
        .order_by(Lesson::position)
        .order_by(Lesson::id)
        .get()
        .await?;
    let lessons: Vec<Row> = lessons
        .iter()
        .map(|lesson| Row {
            lesson,
            has_audio: lesson.audio_path.is_some(),
        })
        .collect();

    Ok(inertia::render("Admin/Lessons/Index", props! { lessons }))
}

pub async fn create() -> Page {
    inertia::render(
        "Admin/Lessons/Edit",
        props! { lesson => None::<Lesson>, sentences => Vec::<Sentence>::new() },
    )
}

pub async fn store(Valid(form): Valid<LessonForm>) -> laravel::Result<Redirect> {
    let position = next_position(form.topic_id).await?;

    let lesson = db::transaction(async |_| {
        let lesson = create!(Lesson {
            topic_id: form.topic_id,
            title: &form.title,
            chinese_title: &form.chinese_title,
            description: &form.description,
            difficulty: form.difficulty,
            duration_minutes: form.duration_minutes,
            sentence_count: form.sentences.len() as i32,
            training_focus: Json(form.training_focus.clone()),
            position,
        })
        .await?;
        save_sentences(&lesson, &form.sentences).await?;

        Ok(lesson)
    })
    .await?;

    inertia::flash("toast", "Lesson created as a draft.")?;

    Ok(redirect!(edit, &lesson))
}

pub async fn edit(lesson: Lesson) -> laravel::Result<Page> {
    let sentences = lesson.sentences().order_by(Sentence::position).get().await?;
    let attempts_count = lesson.attempts().count().await?;

    Ok(inertia::render(
        "Admin/Lessons/Edit",
        props! {
            has_audio => lesson.audio_path.is_some(),
            lesson,
            sentences,
            attempts_count,
        },
    ))
}

pub async fn update(mut lesson: Lesson, Valid(form): Valid<LessonForm>) -> laravel::Result<Redirect> {
    let position = if form.topic_id == lesson.topic_id {
        lesson.position
    } else {
        next_position(form.topic_id).await?
    };

    db::transaction(async |_| {
        save_sentences(&lesson, &form.sentences).await?;
        update!(lesson {
            topic_id: form.topic_id,
            title: &form.title,
            chinese_title: &form.chinese_title,
            description: &form.description,
            difficulty: form.difficulty,
            duration_minutes: form.duration_minutes,
            sentence_count: form.sentences.len() as i32,
            training_focus: Json(form.training_focus.clone()),
            position,
        })
        .await
    })
    .await?;

    inertia::flash("toast", "Lesson saved.")?;

    Ok(Redirect::back())
}

pub async fn destroy(lesson: Lesson) -> laravel::Result<Redirect> {
    if lesson.attempts().exists().await? {
        invalid!(lesson => "Learners have practised this lesson. Unpublish it instead of deleting it.");
    }

    if let Some(path) = &lesson.audio_path {
        storage::disk("local")?.delete(path).await?;
    }
    lesson.delete().await?;

    inertia::flash("toast", "Lesson deleted.")?;

    Ok(redirect!(index))
}

async fn next_position(topic_id: i64) -> laravel::Result<i32> {
    let last = Lesson::query()
        .filter(Lesson::topic_id.eq(topic_id))
        .max(Lesson::position)
        .await?;

    Ok(last.unwrap_or(0) + 1)
}

/// Makes the lesson's sentences match the form: its order is their order, and sentences it leaves out are deleted.
async fn save_sentences(lesson: &Lesson, forms: &[SentenceForm]) -> laravel::Result<()> {
    let kept: Vec<i64> = forms.iter().filter_map(|form| form.id).collect();
    let removed = lesson
        .sentences()
        .filter(Sentence::id.is_not_in(kept))
        .pluck(Sentence::id)
        .await?;
    if Recording::query()
        .filter(Recording::sentence_id.is_in(removed.clone()))
        .exists()
        .await?
    {
        invalid!(sentences => "Learners have recorded a sentence you removed. Edit it instead of deleting it.");
    }
    Sentence::query().filter(Sentence::id.is_in(removed)).delete().await?;

    let mut existing: HashMap<i64, Sentence> = lesson
        .sentences()
        .get()
        .await?
        .into_iter()
        .map(|sentence| (sentence.id, sentence))
        .collect();

    for (index, form) in forms.iter().enumerate() {
        let position = index as i32 + 1;
        let featured_words = Json(form.featured_words.clone());

        match form.id.and_then(|id| existing.remove(&id)) {
            Some(mut sentence) => {
                update!(sentence {
                    position,
                    english_text: &form.english_text,
                    chinese_text: &form.chinese_text,
                    speaker_name: &form.speaker_name,
                    featured_words,
                    start_seconds: form.start_seconds,
                    end_seconds: form.end_seconds,
                })
                .await?;
            }
            None => {
                create!(Sentence {
                    lesson,
                    position,
                    english_text: &form.english_text,
                    chinese_text: &form.chinese_text,
                    speaker_name: &form.speaker_name,
                    featured_words,
                    start_seconds: form.start_seconds,
                    end_seconds: form.end_seconds,
                })
                .await?;
            }
        }
    }

    Ok(())
}
