use laravel::auth::Auth;
use laravel::inertia::{self, Page, props};

use crate::models::{Collection, Lesson, Topic, User};
use crate::support::catalog::{CollectionTile, Learner, LessonCard, ResumeCard};

pub async fn show(auth: Auth<User>, topic: Topic) -> laravel::Result<Page> {
    let user = auth.user().await?;
    let learner = Learner::of(user.as_ref()).await?;

    let lessons = topic
        .lessons()
        .filter(Lesson::is_published())
        .order_by(Lesson::position)
        .order_by(Lesson::id)
        .scope(Lesson::for_cards)
        .get()
        .await?;
    let collections = Collection::query()
        .has_where(
            Collection::lessons,
            Lesson::topic_id.eq(topic.id) & Lesson::is_published(),
        )
        .scope(Collection::with_lessons)
        .order_by(Collection::position)
        .get()
        .await?;
    let collections: Vec<_> = collections
        .iter()
        .map(|collection| CollectionTile::new(collection, &learner))
        .collect();
    let resume = match &user {
        Some(user) => ResumeCard::latest(user, Some(&topic)).await?,
        None => None,
    };

    Ok(inertia::render(
        "Topics/Show",
        props! {
            lessons => LessonCard::list(&lessons, &learner),
            topic,
            collections,
            resume,
        },
    ))
}
