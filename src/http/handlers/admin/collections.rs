pub mod position;

use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::{Collection, Lesson};

#[laravel::input]
#[validate(authenticated)]
pub struct CollectionForm {
    #[validate(required, max_length(80))]
    pub name: String,
    #[validate(max_length(255))]
    pub description: Option<String>,
    #[serde(default)]
    pub lesson_ids: Vec<i64>,
}

pub async fn index() -> laravel::Result<Page> {
    let collections = Collection::query()
        .with_count(Collection::lessons)
        .order_by(Collection::position)
        .get()
        .await?;

    Ok(inertia::render("Admin/Collections/Index", props! { collections }))
}

pub async fn create() -> laravel::Result<Page> {
    Ok(inertia::render(
        "Admin/Collections/Edit",
        props! { collection => None::<Collection>, lesson_ids => Vec::<i64>::new(), lessons => choices().await? },
    ))
}

pub async fn store(Valid(form): Valid<CollectionForm>) -> laravel::Result<Redirect> {
    let position = Collection::query().max(Collection::position).await?.unwrap_or(0) + 1;

    let collection = create!(Collection {
        name: &form.name,
        description: &form.description,
        position
    })
    .await?;
    collection.lessons().sync(existing(form.lesson_ids).await?).await?;

    inertia::flash("toast", "Collection created.")?;

    Ok(redirect!(index))
}

pub async fn edit(collection: Collection) -> laravel::Result<Page> {
    let lesson_ids = collection.lessons().query().pluck(Lesson::id).await?;

    Ok(inertia::render(
        "Admin/Collections/Edit",
        props! { collection, lesson_ids, lessons => choices().await? },
    ))
}

pub async fn update(mut collection: Collection, Valid(form): Valid<CollectionForm>) -> laravel::Result<Redirect> {
    update!(collection {
        name: &form.name,
        description: &form.description
    })
    .await?;
    collection.lessons().sync(existing(form.lesson_ids).await?).await?;

    inertia::flash("toast", "Collection saved.")?;

    Ok(redirect!(index))
}

pub async fn destroy(collection: Collection) -> laravel::Result<Redirect> {
    collection.delete().await?;

    inertia::flash("toast", "Collection deleted.")?;

    Ok(redirect!(index))
}

/// Every lesson a collection could hold, for the editor's checklist.
async fn choices() -> laravel::Result<Vec<Lesson>> {
    Lesson::query()
        .order_by(Lesson::topic_id)
        .order_by(Lesson::position)
        .get()
        .await
}

async fn existing(lesson_ids: Vec<i64>) -> laravel::Result<Vec<i64>> {
    Lesson::query()
        .filter(Lesson::id.is_in(lesson_ids))
        .pluck(Lesson::id)
        .await
}
