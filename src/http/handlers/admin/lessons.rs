pub mod highlight;
pub mod position;
pub mod publication;

use std::collections::HashMap;

use laravel::db::{self, Json};
use laravel::http::UploadedFile;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::storage;
use laravel::validation::{InvalidInput, invalid};
use serde::Serialize;

use crate::http::handlers::admin::subtopics;
use crate::models::{Collection, Difficulty, Lesson, LessonStatus, Recording, Sentence, Topic};

#[laravel::input]
pub struct SentenceForm {
    pub id: Option<i64>,
    #[validate(required.message("English text can't be blank."), max_length(500), label = "English text")]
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

/// The whole editor in one multipart form, so a lesson, its sentences and its audio are saved together.
#[laravel::input]
#[validate(authenticated)]
pub struct LessonForm {
    #[validate(required.message("Title can't be blank."), max_length(255))]
    pub title: String,
    #[validate(max_length(255))]
    pub chinese_title: Option<String>,
    #[validate(max_length(255))]
    pub description: Option<String>,
    /// A name no topic has yet creates the topic.
    #[validate(required.message("Topic can't be blank."), max_length(60), label = "topic")]
    pub topic_name: String,
    /// A name the topic has no subtopic for yet creates the subtopic.
    #[validate(required.message("Subtopic can't be blank."), max_length(60), label = "subtopic")]
    pub subtopic_name: String,
    pub difficulty: Difficulty,
    #[validate(min_value(1), max_value(120))]
    pub duration_minutes: Option<i32>,
    #[serde(default)]
    #[validate(max_items(8), each(required, max_length(40)))]
    pub tags: Vec<String>,
    #[serde(default)]
    pub highlighted: bool,
    pub status: LessonStatus,
    #[serde(default)]
    pub collection_ids: Vec<i64>,
    #[validate(mimes("audio/*", "video/mp4", "video/webm"), max_kilobytes(51200))]
    pub audio: Option<UploadedFile>,
    #[serde(default)]
    #[validate(required.message("Add at least one sentence."), max_items(200))]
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

pub async fn create() -> laravel::Result<Page> {
    Ok(inertia::render(
        "Admin/Lessons/Edit",
        props! {
            lesson => None::<Lesson>,
            sentences => Vec::<Sentence>::new(),
            collection_ids => Vec::<i64>::new(),
            collections => collections().await?,
        },
    ))
}

pub async fn store(Valid(form): Valid<LessonForm>) -> laravel::Result<Redirect> {
    check_playback(&form, form.audio.is_some())?;

    let audio_path = store_audio(&form).await?;
    let lesson = db::transaction(async |_| {
        let topic = topic_named(&form.topic_name).await?;
        let subtopic = subtopics::named(&topic, &form.subtopic_name).await?;
        let lesson = create!(Lesson {
            topic: &topic,
            subtopic: &subtopic,
            title: &form.title,
            chinese_title: &form.chinese_title,
            description: &form.description,
            difficulty: form.difficulty,
            duration_minutes: form.duration_minutes,
            sentence_count: form.sentences.len() as i32,
            tags: Json(form.tags.clone()),
            highlighted: form.highlighted,
            status: form.status,
            position: next_position(topic.id).await?,
            audio_path: &audio_path,
        })
        .await?;
        save_sentences(&lesson, &form.sentences).await?;
        lesson.collections().sync(existing(&form.collection_ids).await?).await?;

        Ok(lesson)
    })
    .await?;

    let saved = match lesson.status {
        LessonStatus::Published => "Lesson published.",
        LessonStatus::Draft => "Draft saved.",
    };
    inertia::flash("toast", saved)?;

    Ok(redirect!(edit, &lesson))
}

pub async fn edit(lesson: Lesson) -> laravel::Result<Page> {
    let sentences = lesson.sentences().order_by(Sentence::position).get().await?;
    let attempts_count = lesson.attempts().count().await?;
    let collection_ids = lesson.collections().query().pluck(Collection::id).await?;

    Ok(inertia::render(
        "Admin/Lessons/Edit",
        props! {
            has_audio => lesson.audio_path.is_some(),
            lesson,
            sentences,
            attempts_count,
            collection_ids,
            collections => collections().await?,
        },
    ))
}

pub async fn update(mut lesson: Lesson, Valid(form): Valid<LessonForm>) -> laravel::Result<Redirect> {
    check_playback(&form, form.audio.is_some() || lesson.audio_path.is_some())?;

    let was = lesson.status;
    let replaced_audio = lesson.audio_path.clone();
    let audio_path = store_audio(&form).await?;

    db::transaction(async |_| {
        let topic = topic_named(&form.topic_name).await?;
        let subtopic = subtopics::named(&topic, &form.subtopic_name).await?;
        let position = if topic.id == lesson.topic_id {
            lesson.position
        } else {
            next_position(topic.id).await?
        };

        save_sentences(&lesson, &form.sentences).await?;
        lesson.collections().sync(existing(&form.collection_ids).await?).await?;
        update!(lesson {
            topic: &topic,
            subtopic: &subtopic,
            title: &form.title,
            chinese_title: &form.chinese_title,
            description: &form.description,
            difficulty: form.difficulty,
            duration_minutes: form.duration_minutes,
            sentence_count: form.sentences.len() as i32,
            tags: Json(form.tags.clone()),
            highlighted: form.highlighted,
            status: form.status,
            position,
            audio_path: audio_path.clone().or(lesson.audio_path.clone()),
        })
        .await
    })
    .await?;

    if let (Some(_), Some(previous)) = (&audio_path, &replaced_audio) {
        storage::delete(previous).await?;
    }

    let saved = match (was, lesson.status) {
        (LessonStatus::Draft, LessonStatus::Published) => "Lesson published.",
        (LessonStatus::Published, LessonStatus::Draft) => "Moved to draft.",
        (_, LessonStatus::Published) => "Changes saved.",
        (_, LessonStatus::Draft) => "Draft saved.",
    };
    inertia::flash("toast", saved)?;

    Ok(Redirect::back())
}

pub async fn destroy(lesson: Lesson) -> laravel::Result<Redirect> {
    if lesson.attempts().exists().await? {
        invalid!(lesson => "Learners have practised this lesson. Unpublish it instead of deleting it.");
    }

    if let Some(path) = &lesson.audio_path {
        storage::delete(path).await?;
    }
    lesson.delete().await?;

    inertia::flash("toast", "Lesson deleted.")?;

    Ok(redirect!(index))
}

/// Learners play one sentence at a time out of the lesson's single recording, so a range must run forwards, and
/// a live lesson needs the recording and a range for every sentence. A draft may wait for both.
fn check_playback(form: &LessonForm, has_audio: bool) -> laravel::Result<()> {
    let publishing = form.status == LessonStatus::Published;
    let mut errors = InvalidInput::new();

    if publishing && !has_audio {
        errors.add("audio", "Add the lesson audio before publishing.");
    }
    for (index, sentence) in form.sentences.iter().enumerate() {
        let problem = match (sentence.start_seconds, sentence.end_seconds) {
            (Some(start), Some(end)) if end <= start => Some(("end_seconds", "End time must be after the start time.")),
            (Some(_), Some(_)) => None,
            _ if publishing => Some(("start_seconds", "Set a start and an end time before publishing.")),
            _ => None,
        };
        if let Some((field, message)) = problem {
            errors.add(format!("sentences.{index}.{field}"), message);
        }
    }

    if errors.is_empty() { Ok(()) } else { Err(errors.into()) }
}

async fn store_audio(form: &LessonForm) -> laravel::Result<Option<String>> {
    match &form.audio {
        Some(audio) => Ok(Some(audio.store("lessons").await?)),
        None => Ok(None),
    }
}

async fn topic_named(name: &str) -> laravel::Result<Topic> {
    let position = Topic::query().max(Topic::position).await?.unwrap_or(0) + 1;

    Topic::first_or_create(Topic::name.eq(name), create!(Topic { position, .. })).await
}

/// Every collection, for the editor's checklist.
async fn collections() -> laravel::Result<Vec<Collection>> {
    Collection::query().order_by(Collection::position).get().await
}

async fn existing(collection_ids: &[i64]) -> laravel::Result<Vec<i64>> {
    Collection::query()
        .filter(Collection::id.is_in(collection_ids.to_vec()))
        .pluck(Collection::id)
        .await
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
