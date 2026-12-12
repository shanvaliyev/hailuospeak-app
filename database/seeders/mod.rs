use laravel::db::{Json, seeder};
use laravel::model::create;
use laravel::time::{Dates, ToSpan};
use serde::Deserialize;

use crate::models::{
    Attempt, Collection, Difficulty, Lesson, LessonStatus, Level, Recording, Role, Sentence, Subtopic, Topic, User,
    WordScore, WordStatus,
};

#[derive(Deserialize)]
struct TopicSeed {
    name: String,
    icon: String,
    tint: String,
    description: String,
    lessons: Vec<LessonSeed>,
}

#[derive(Deserialize)]
struct LessonSeed {
    title: String,
    chinese_title: String,
    subtopic: String,
    difficulty: Difficulty,
    duration_minutes: i32,
    tags: Vec<String>,
    highlighted: bool,
    sentences: Vec<SentenceSeed>,
}

#[derive(Deserialize)]
struct SentenceSeed {
    english: String,
    chinese: String,
    featured_words: Vec<String>,
    speaker: Option<String>,
}

pub const DEMO_PHONE: &str = "13800138000";

#[seeder(default, without_events)]
pub async fn database() -> laravel::Result<()> {
    if Topic::query().exists().await? {
        return Ok(());
    }

    catalog().await?;
    collections().await?;
    demo_learner().await
}

async fn catalog() -> laravel::Result<()> {
    let topics: Vec<TopicSeed> = serde_json::from_str(include_str!("catalog.json")).expect("catalog.json is valid");

    for (topic_position, seed) in topics.into_iter().enumerate() {
        let topic = create!(Topic {
            name: seed.name,
            description: seed.description,
            icon: seed.icon,
            tint: seed.tint,
            position: topic_position as i32 + 1,
        })
        .await?;

        for (lesson_position, seed) in seed.lessons.into_iter().enumerate() {
            // Subtopics take the order their first lesson appears in.
            let subtopic = Subtopic::first_or_create(
                Subtopic::topic_id.eq(topic.id) & Subtopic::name.eq(&seed.subtopic),
                create!(Subtopic {
                    position: lesson_position as i32 + 1,
                    ..
                }),
            )
            .await?;
            let lesson = create!(Lesson {
                topic: &topic,
                subtopic: &subtopic,
                title: seed.title,
                chinese_title: seed.chinese_title,
                difficulty: seed.difficulty,
                duration_minutes: seed.duration_minutes,
                sentence_count: seed.sentences.len() as i32,
                tags: Json(seed.tags),
                highlighted: seed.highlighted,
                status: LessonStatus::Published,
                position: lesson_position as i32 + 1,
            })
            .await?;

            for (sentence_position, seed) in seed.sentences.into_iter().enumerate() {
                create!(Sentence {
                    lesson: &lesson,
                    position: sentence_position as i32 + 1,
                    english_text: seed.english,
                    chinese_text: seed.chinese,
                    featured_words: Json(seed.featured_words),
                    speaker_name: seed.speaker,
                })
                .await?;
            }
        }
    }

    Ok(())
}

async fn collections() -> laravel::Result<()> {
    let lessons = Lesson::query().order_by(Lesson::id).get().await?;

    let mut first_of_each_topic: Vec<i64> = Vec::new();
    let mut seen_topics = Vec::new();
    for lesson in &lessons {
        if !seen_topics.contains(&lesson.topic_id) {
            seen_topics.push(lesson.topic_id);
            first_of_each_topic.push(lesson.id);
        }
    }
    let highlighted: Vec<i64> = lessons
        .iter()
        .filter(|lesson| lesson.highlighted)
        .take(8)
        .map(|lesson| lesson.id)
        .collect();
    let quick: Vec<i64> = lessons
        .iter()
        .filter(|lesson| lesson.duration_minutes.is_some_and(|minutes| minutes <= 7))
        .take(8)
        .map(|lesson| lesson.id)
        .collect();

    let shelves = [
        (
            "First words out loud",
            "One easy lesson from every topic. Start speaking before you start doubting.",
            first_of_each_topic,
        ),
        (
            "Editor's picks",
            "The lessons our team keeps coming back to, mixed across topics.",
            highlighted,
        ),
        (
            "Five-minute echoes",
            "Short lessons for a bus ride or a coffee queue.",
            quick,
        ),
    ];

    for (position, (name, description, lesson_ids)) in shelves.into_iter().enumerate() {
        let collection = create!(Collection {
            name,
            description,
            position: position as i32 + 1,
        })
        .await?;

        collection.lessons().attach(lesson_ids).await?;
    }

    Ok(())
}

/// A demo admin with one finished lesson and one in progress, so every page has data to render.
async fn demo_learner() -> laravel::Result<()> {
    let learner = create!(User {
        phone_number: DEMO_PHONE,
        name: "Shan",
        role: Role::Admin,
        level: Level::Intermediate,
    })
    .await?;

    let finished = Lesson::query()
        .filter(Lesson::title.eq("Ordering Coffee"))
        .first_or_fail()
        .await?;
    let started_at = laravel::now().minus(1.day());
    let attempt = create!(Attempt {
        user: &learner,
        lesson: &finished,
        started_at: &started_at,
        completed_at: started_at.plus(6.minutes()),
    })
    .await?;

    for sentence in finished.sentences().order_by(Sentence::position).get().await? {
        let word_scores: Vec<WordScore> = sentence
            .english_text
            .split_whitespace()
            .enumerate()
            .map(|(index, word)| {
                let score = 0.6 + ((index * 7 + sentence.id as usize) % 40) as f64 / 100.0;
                WordScore {
                    text: word.to_owned(),
                    status: if score >= 0.65 {
                        WordStatus::Correct
                    } else {
                        WordStatus::Weak
                    },
                    score: Some(score),
                }
            })
            .collect();
        let mean = word_scores.iter().filter_map(|word| word.score).sum::<f64>() / word_scores.len() as f64;

        create!(Recording {
            attempt: &attempt,
            sentence: &sentence,
            audio_path: "",
            duration_ms: 3200,
            score: (mean * 100.0).round() as i32,
            word_scores: Json(word_scores),
            created_at: started_at.plus(5.minutes()),
            updated_at: started_at.plus(5.minutes()),
        })
        .await?;
    }

    let in_progress = Lesson::query()
        .filter(Lesson::title.eq("Making Breakfast"))
        .first_or_fail()
        .await?;
    let started_at = laravel::now().minus(1.hour());
    let attempt = create!(Attempt {
        user: &learner,
        lesson: &in_progress,
        started_at: &started_at,
    })
    .await?;

    if let Some(sentence) = in_progress.sentences().order_by(Sentence::position).first().await? {
        create!(Recording {
            attempt: &attempt,
            sentence: &sentence,
            audio_path: "",
            duration_ms: 2800,
            score: 88,
            created_at: &started_at,
            updated_at: &started_at,
        })
        .await?;
    }

    Ok(())
}
