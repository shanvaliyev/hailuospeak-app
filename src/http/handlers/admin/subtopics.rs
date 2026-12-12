pub mod position;

use laravel::inertia;
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::models::{Subtopic, Topic};

#[laravel::input]
#[validate(authenticated)]
pub struct SubtopicForm {
    #[validate(required, max_length(60))]
    pub name: String,
}

pub async fn store(topic: Topic, Valid(form): Valid<SubtopicForm>) -> laravel::Result<Redirect> {
    ensure_unused(&form.name, topic.id, None).await?;

    create!(Subtopic {
        topic: &topic,
        name: &form.name,
        position: next_position(topic.id).await?,
    })
    .await?;

    inertia::flash("toast", "Subtopic added.")?;

    Ok(Redirect::back())
}

pub async fn update(mut subtopic: Subtopic, Valid(form): Valid<SubtopicForm>) -> laravel::Result<Redirect> {
    ensure_unused(&form.name, subtopic.topic_id, Some(subtopic.id)).await?;

    update!(subtopic { name: &form.name }).await?;

    inertia::flash("toast", "Subtopic renamed.")?;

    Ok(Redirect::back())
}

pub async fn destroy(subtopic: Subtopic) -> laravel::Result<Redirect> {
    if subtopic.lessons().exists().await? {
        invalid!(subtopic => "Move this subtopic's lessons to another one first.");
    }

    subtopic.delete().await?;

    inertia::flash("toast", "Subtopic deleted.")?;

    Ok(Redirect::back())
}

/// The topic's subtopic of that name, made at the end of the topic if it has none.
pub async fn named(topic: &Topic, name: &str) -> laravel::Result<Subtopic> {
    let position = next_position(topic.id).await?;

    Subtopic::first_or_create(
        Subtopic::topic_id.eq(topic.id) & Subtopic::name.eq(name),
        create!(Subtopic { position, .. }),
    )
    .await
}

async fn next_position(topic_id: i64) -> laravel::Result<i32> {
    let last = Subtopic::query()
        .filter(Subtopic::topic_id.eq(topic_id))
        .max(Subtopic::position)
        .await?;

    Ok(last.unwrap_or(0) + 1)
}

async fn ensure_unused(name: &str, topic_id: i64, except: Option<i64>) -> laravel::Result<()> {
    let taken = Subtopic::query()
        .filter(Subtopic::topic_id.eq(topic_id) & Subtopic::name.eq(name))
        .when_some(except, |query, id| query.filter(Subtopic::id.ne(id)))
        .exists()
        .await?;
    if taken {
        invalid!(name => "This topic already has a subtopic with that name.");
    }

    Ok(())
}
