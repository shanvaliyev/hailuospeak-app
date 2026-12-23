pub mod position;

use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::Serialize;

use crate::models::{Collection, Lesson, LessonStatus};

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

/// A collection as the admin list shows it. Learners only see one once it has a live lesson.
#[derive(Serialize)]
struct Row<'a> {
    id: i64,
    name: &'a str,
    description: Option<&'a str>,
    lessons_count: usize,
    published_count: usize,
    updated_at: Timestamp,
}

pub async fn index() -> laravel::Result<Page> {
    let collections = Collection::query()
        .with(Collection::lessons)
        .order_by(Collection::position)
        .get()
        .await?;
    let collections: Vec<Row> = collections
        .iter()
        .map(|collection| Row {
            id: collection.id,
            name: &collection.name,
            description: collection.description.as_deref(),
            lessons_count: collection.lessons.len(),
            published_count: collection
                .lessons
                .iter()
                .filter(|lesson| lesson.status == LessonStatus::Published)
                .count(),
            updated_at: collection.updated_at,
        })
        .collect();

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

    db::transaction(async |_| {
        let collection = create!(Collection {
            name: &form.name,
            description: &form.description,
            position
        })
        .await?;
        collection.lessons().sync(existing(form.lesson_ids).await?).await?;

        Ok(())
    })
    .await?;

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

    inertia::flash("toast", "Collection deleted. Its lessons were not touched.")?;

    Ok(redirect!(index))
}

/// Every lesson a collection could hold, for the editor's checklist.
async fn choices() -> laravel::Result<Vec<Lesson>> {
    Lesson::query().order_by(Lesson::title).order_by(Lesson::id).get().await
}

async fn existing(lesson_ids: Vec<i64>) -> laravel::Result<Vec<i64>> {
    Lesson::query()
        .filter(Lesson::id.is_in(lesson_ids))
        .pluck(Lesson::id)
        .await
}
