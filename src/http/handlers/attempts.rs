use laravel::inertia::{self, Page, props};
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::actions;
use crate::http::handlers::lessons;
use crate::models::{Attempt, AttemptPolicy, Lesson, Sentence, User};
use crate::support::activity::Activity;
use crate::support::catalog::{Learner, LessonCard, TopicTag, average};

/// The lesson report: the celebration card, then every sentence with the learner's take on it.
pub async fn show(Authenticated(user): Authenticated<User>, mut attempt: Attempt) -> laravel::Result<Page> {
    user.authorize(AttemptPolicy::manage, &attempt).await?;

    attempt
        .load((Attempt::lesson.with(Lesson::topic), Attempt::recordings))
        .await?;
    let lesson = &*attempt.lesson;
    let sentences = lesson.sentences().order_by(Sentence::position).get().await?;

    let scores: Vec<i32> = attempt
        .recordings
        .iter()
        .filter_map(|recording| recording.score)
        .collect();
    let seconds = attempt
        .recordings
        .iter()
        .map(|recording| recording.duration_ms)
        .sum::<i32>()
        / 1000;

    let learner = Learner::of(Some(&user)).await?;
    let next_lesson = Lesson::query()
        .filter(Lesson::is_published() & Lesson::topic_id.eq(lesson.topic_id) & Lesson::position.gt(lesson.position))
        .order_by(Lesson::position)
        .scope(Lesson::for_cards)
        .first()
        .await?
        .map(|lesson| LessonCard::new(&lesson, &learner));

    Ok(inertia::render(
        "Attempts/Show",
        props! {
            attempt => attempt.without_relations(),
            lesson => lesson.without_relations(),
            topic => TopicTag::from(&*lesson.topic),
            has_audio => lesson.audio_path.is_some(),
            sentences,
            recordings => &*attempt.recordings,
            score => average(&scores),
            seconds,
            streak => Activity::of(&user).await?.streak(),
            next_lesson,
        },
    ))
}

/// Finishes the lesson.
pub async fn update(Authenticated(user): Authenticated<User>, mut attempt: Attempt) -> laravel::Result<Redirect> {
    user.authorize(AttemptPolicy::manage, &attempt).await?;

    if !attempt.recordings().exists().await? {
        invalid!(attempt => "Echo at least one sentence before finishing the lesson.");
    }
    if attempt.completed_at.is_none() {
        update!(attempt {
            completed_at: laravel::now()
        })
        .await?;
    }

    Ok(redirect!(show, &attempt))
}

/// Throws away an unfinished attempt's takes, so the learner starts the lesson over.
pub async fn destroy(Authenticated(user): Authenticated<User>, attempt: Attempt) -> laravel::Result<Redirect> {
    user.authorize(AttemptPolicy::manage, &attempt).await?;
    laravel::abort_if(attempt.completed_at.is_some(), 409)?;

    actions::recordings::restart(&attempt).await?;

    Ok(redirect!(lessons::show, attempt.lesson_id))
}
