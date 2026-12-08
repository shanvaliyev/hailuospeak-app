use laravel::db::Json;
use laravel::http::UploadedFile;
use laravel::model::{create, update};
use laravel::storage;

use crate::models::{Attempt, Lesson, Recording, Sentence, User};
use crate::services::speech;
use crate::support::scoring::{score_words, sentence_score};

/// Stores and scores a learner's take on a sentence, starting an attempt at the lesson if needed.
///
/// When the speech service is unreachable the take is kept unscored, so the learner can still
/// listen back and move on.
pub async fn save(
    user: &User,
    lesson: &Lesson,
    sentence: &Sentence,
    audio: &UploadedFile,
    duration_ms: i32,
) -> laravel::Result<Recording> {
    let attempt = match Attempt::in_progress(user, lesson).first().await? {
        Some(attempt) => attempt,
        None => {
            create!(Attempt {
                user,
                lesson,
                started_at: laravel::now()
            })
            .await?
        }
    };

    let words = match speech::transcribe(audio).await {
        Ok(spoken) => score_words(&sentence.english_text, &spoken),
        Err(error) => {
            laravel::report(error);
            Vec::new()
        }
    };
    let score = sentence_score(&words);
    let audio_path = audio.store(format!("recordings/{}", attempt.id)).disk("local").await?;

    let previous = attempt
        .recordings()
        .filter(Recording::sentence_id.eq(sentence.id))
        .first()
        .await?;
    let Some(mut recording) = previous else {
        return create!(Recording {
            attempt: &attempt,
            sentence,
            audio_path,
            duration_ms,
            score,
            word_scores: Json(words),
            recorded_at: laravel::now(),
        })
        .await;
    };

    storage::disk("local")?.delete(&recording.audio_path).await?;
    update!(recording {
        audio_path,
        duration_ms,
        score,
        word_scores: Json(words),
        recorded_at: laravel::now()
    })
    .await?;

    Ok(recording)
}

/// Throws away every take of an attempt, so the learner starts the lesson over.
///
/// The attempt itself stays: it's what makes the lesson one of a free learner's lessons.
pub async fn restart(attempt: &Attempt) -> laravel::Result<()> {
    storage::disk("local")?
        .delete_directory(&format!("recordings/{}", attempt.id))
        .await?;
    attempt.recordings().delete().await?;

    Ok(())
}
