use laravel::auth::Auth;
use laravel::inertia::{self, Page, props};

use crate::models::{Collection, User};
use crate::support::catalog::{CollectionTile, Learner, LessonCard};

pub async fn index(auth: Auth<User>) -> laravel::Result<Page> {
    let learner = Learner::of(auth.user().await?.as_ref()).await?;

    let collections = Collection::query()
        .scope(Collection::with_lessons)
        .order_by(Collection::position)
        .get()
        .await?;
    let collections: Vec<_> = collections
        .iter()
        .map(|collection| CollectionTile::new(collection, &learner))
        .collect();

    Ok(inertia::render("Collections/Index", props! { collections }))
}

pub async fn show(auth: Auth<User>, collection: Collection) -> laravel::Result<Page> {
    let learner = Learner::of(auth.user().await?.as_ref()).await?;

    let collection = Collection::query()
        .scope(Collection::with_lessons)
        .filter(Collection::id.eq(collection.id))
        .first_or_fail()
        .await?;

    Ok(inertia::render(
        "Collections/Show",
        props! {
            lessons => LessonCard::list(&collection.lessons, &learner),
            collection => CollectionTile::new(&collection, &learner),
        },
    ))
}
