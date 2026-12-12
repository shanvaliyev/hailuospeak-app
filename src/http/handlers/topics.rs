use laravel::auth::Auth;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::models::{Collection, Lesson, Sentence, Subtopic, Topic, User};
use crate::support::catalog::{CollectionTile, Learner, LessonCard, ResumeCard};

#[laravel::query]
pub struct TopicSearch {
    pub search: Option<String>,
}

/// Every topic with its lessons, or the lessons a search finds across all of them.
pub async fn index(auth: Auth<User>, Query(TopicSearch { search }): Query<TopicSearch>) -> laravel::Result<Page> {
    let learner = Learner::of(auth.user().await?.as_ref()).await?;

    let lessons = Lesson::query()
        .filter(Lesson::is_published())
        .when_some(search.as_deref(), |query, search| {
            query.filter(
                Lesson::title.contains(search)
                    | Lesson::chinese_title.contains(search)
                    | Lesson::sentences.exists_where(Sentence::english_text.contains(search)),
            )
        })
        .order_by(Lesson::position)
        .order_by(Lesson::id)
        .scope(Lesson::for_cards)
        .get()
        .await?;
    let collections = Collection::query()
        .scope(Collection::with_lessons)
        .order_by(Collection::position)
        .get()
        .await?;
    let collections: Vec<_> = collections
        .iter()
        .map(|collection| CollectionTile::new(collection, &learner))
        .collect();

    Ok(inertia::render(
        "Topics/Index",
        props! {
            lessons => LessonCard::list(&lessons, &learner),
            collections,
            search,
        },
    ))
}

pub async fn show(auth: Auth<User>, topic: Topic) -> laravel::Result<Page> {
    let user = auth.user().await?;
    let learner = Learner::of(user.as_ref()).await?;

    let subtopics = topic
        .subtopics()
        .order_by(Subtopic::position)
        .order_by(Subtopic::id)
        .get()
        .await?;
    let lessons = topic
        .lessons()
        .filter(Lesson::is_published())
        .order_by(Lesson::position)
        .order_by(Lesson::id)
        .scope(Lesson::for_cards)
        .get()
        .await?;
    let resume = match &user {
        Some(user) => ResumeCard::latest(user, Some(&topic)).await?,
        None => None,
    };

    Ok(inertia::render(
        "Topics/Show",
        props! {
            lessons => LessonCard::list(&lessons, &learner),
            topic,
            subtopics,
            resume,
        },
    ))
}
