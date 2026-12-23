use laravel::db::{self, Json};
use laravel::http::UploadedFile;
use laravel::model::{create, update};
use laravel::storage;

use crate::models::{Attempt, Lesson, Recording, Sentence, User, WordScore};
use crate::services::speech::Speech;
use crate::support::scoring::{score_words, sentence_score};

/// Stores and scores a learner's take on a sentence, starting an attempt at the lesson if needed.
///
/// When the take can't be scored (the speech model isn't installed, say, or the audio can't be read) it is kept
/// unscored, so the learner can still listen back and move on.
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
            // A lost connection must not replay this insert and start a second attempt.
            db::transaction(async |_| {
                create!(Attempt {
                    user,
                    lesson,
                    started_at: laravel::now()
                })
                .await
            })
            .await?
        }
    };

    let words = scored_words(audio, sentence).await.unwrap_or_else(|error| {
        laravel::report(error);
        Vec::new()
    });
    let score = sentence_score(&words);
    let audio_path = audio.store(format!("recordings/{}", attempt.id)).await?;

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
        })
        .await;
    };

    storage::delete(&recording.audio_path).await?;
    update!(recording {
        audio_path,
        duration_ms,
        score,
        word_scores: Json(words),
    })
    .await?;

    Ok(recording)
}

async fn scored_words(audio: &UploadedFile, sentence: &Sentence) -> laravel::Result<Vec<WordScore>> {
    let speech = laravel::resolve::<Speech>().await?;
    let hearing = speech.hear(audio).await?;

    Ok(score_words(&sentence.english_text, &hearing))
}

/// Throws away every take of an attempt, so the learner starts the lesson over.
///
/// The attempt itself stays: it's what makes the lesson one of a free learner's lessons.
pub async fn restart(attempt: &Attempt) -> laravel::Result<()> {
    storage::delete_directory(&format!("recordings/{}", attempt.id)).await?;
    attempt.recordings().delete().await?;

    Ok(())
}
