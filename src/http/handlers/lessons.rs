pub mod audio;
pub mod recordings;

use laravel::auth::Auth;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use serde::{Deserialize, Serialize};

use crate::http::handlers::pricing;
use crate::models::{Attempt, Difficulty, Lesson, Recording, Sentence, User};
use crate::support::catalog::{Learner, LessonCard, ResumeCard, TopicTag};

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Sort {
    #[default]
    Recommended,
    Newest,
    Shortest,
}

#[laravel::query]
#[derive(Serialize)]
pub struct LessonFilters {
    pub topic: Option<i64>,
    #[default]
    pub levels: Vec<Difficulty>,
    pub search: Option<String>,
    #[default]
    pub sort: Sort,
}

pub async fn index(auth: Auth<User>, Query(filters): Query<LessonFilters>) -> laravel::Result<Page> {
    let user = auth.user().await?;
    let learner = Learner::of(user.as_ref()).await?;

    let lessons = Lesson::query()
        .filter(Lesson::is_published())
        .when_some(filters.topic, |query, topic| query.filter(Lesson::topic_id.eq(topic)))
        .when(!filters.levels.is_empty(), |query| {
            query.filter(Lesson::difficulty.is_in(filters.levels.clone()))
        })
        .when_some(filters.search.as_deref(), |query, search| {
            query.filter(
                Lesson::title.contains(search)
                    | Lesson::chinese_title.contains(search)
                    | Lesson::sentences.exists_where(Sentence::english_text.contains(search)),
            )
        });
    let lessons = match filters.sort {
        Sort::Recommended => lessons.order_by(Lesson::highlighted.desc()).order_by(Lesson::position),
        Sort::Newest => lessons.latest(Lesson::created_at),
        Sort::Shortest => lessons.order_by(Lesson::duration_minutes),
    };
    let lessons = lessons
        .order_by(Lesson::id.desc())
        .scope(Lesson::for_cards)
        .get()
        .await?;

    let total = Lesson::query().filter(Lesson::is_published()).count().await?;
    let resume = match &user {
        Some(user) => ResumeCard::latest(user, None).await?,
        None => None,
    };

    Ok(inertia::render(
        "Lessons/Index",
        props! {
            lessons => LessonCard::list(&lessons, &learner),
            filters,
            total,
            resume,
        },
    ))
}

/// The practice room: one sentence at a time, picking up where the learner stopped.
pub async fn show(
    Authenticated(user): Authenticated<User>,
    session: Session,
    mut lesson: Lesson,
) -> laravel::Result<Response> {
    laravel::abort_unless(lesson.is_visible_to(&user), 404)?;

    if !user.can_access(&lesson).await? {
        session.put("intended_lesson_id", lesson.id);

        return Ok(redirect!(pricing::show).into_response());
    }

    lesson.load(Lesson::topic).await?;
    let sentences = lesson.sentences().order_by(Sentence::position).get().await?;
    let attempt = Attempt::in_progress(&user, &lesson).first().await?;
    let recordings = match &attempt {
        Some(attempt) => attempt.recordings().order_by(Recording::recorded_at).get().await?,
        None => Vec::new(),
    };

    Ok(inertia::render(
        "Lessons/Show",
        props! {
            topic => TopicTag::from(&*lesson.topic),
            has_audio => lesson.audio_path.is_some(),
            lesson => lesson.without_relations(),
            sentences,
            attempt_id => attempt.map(|attempt| attempt.id),
            recordings,
        },
    )
    .into_response())
}
