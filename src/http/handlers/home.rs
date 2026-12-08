use laravel::auth::Auth;
use laravel::inertia::{self, Page, props};
use serde_json::json;

use crate::models::{Collection, Lesson, User};
use crate::support::activity::{Activity, DAILY_GOAL};
use crate::support::catalog::{CollectionTile, Learner, LessonCard, ResumeCard};

#[laravel::auth::page(home)]
pub async fn show(auth: Auth<User>) -> laravel::Result<Page> {
    let user = auth.user().await?;
    let learner = Learner::of(user.as_ref()).await?;

    let newest = Lesson::query()
        .filter(Lesson::is_published())
        .scope(Lesson::for_cards)
        .latest(Lesson::created_at)
        .order_by(Lesson::id.desc())
        .limit(4)
        .get()
        .await?;
    let trending = Lesson::query()
        .filter(Lesson::is_published() & Lesson::highlighted.eq(true))
        .scope(Lesson::for_cards)
        .order_by(Lesson::position)
        .order_by(Lesson::id)
        .limit(6)
        .get()
        .await?;
    let collections = Collection::query()
        .scope(Collection::with_lessons)
        .order_by(Collection::position)
        .limit(3)
        .get()
        .await?;
    let collections: Vec<_> = collections
        .iter()
        .map(|collection| CollectionTile::new(collection, &learner))
        .collect();

    let (resume, activity) = match &user {
        Some(user) => {
            let activity = Activity::of(user).await?;
            let activity = json!({
                "streak": activity.streak(),
                "week": activity.week(),
                "sentences_today": activity.sentences_today(),
                "daily_goal": DAILY_GOAL,
            });

            (ResumeCard::latest(user, None).await?, Some(activity))
        }
        None => (None, None),
    };

    Ok(inertia::render(
        "Home",
        props! {
            quick_start => LessonCard::list(&newest, &learner),
            trending => LessonCard::list(&trending, &learner),
            collections,
            resume,
            activity,
        },
    ))
}
