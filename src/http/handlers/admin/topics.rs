pub mod position;
pub mod publication;

use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::invalid;
use laravel::{db, inertia};

use crate::models::Topic;

#[laravel::input(fills = Topic)]
#[validate(authenticated)]
pub struct TopicForm {
    #[validate(required, max_length(60))]
    pub name: String,
    #[validate(
        required,
        one_of(["clock", "briefcase", "plane", "coffee", "message", "book", "tv", "heart", "home"])
    )]
    pub icon: String,
    #[validate(required, one_of(["blue", "green", "pink", "gray"]))]
    pub tint: String,
}

pub async fn store(Valid(form): Valid<TopicForm>) -> laravel::Result<Redirect> {
    let position = Topic::query().max(Topic::position).await?.unwrap_or(0) + 1;

    // Topic names aren't unique, so don't replay the insert on a lost connection.
    db::transaction(async |_| create!(Topic { position, ..form }).await).await?;

    inertia::flash("toast", "Topic added.")?;

    Ok(Redirect::back())
}

pub async fn update(mut topic: Topic, Valid(form): Valid<TopicForm>) -> laravel::Result<Redirect> {
    let renamed = topic.name != form.name;
    update!(topic { ..form }).await?;

    inertia::flash("toast", if renamed { "Topic renamed." } else { "Topic saved." })?;

    Ok(Redirect::back())
}

pub async fn destroy(topic: Topic) -> laravel::Result<Redirect> {
    if topic.lessons().exists().await? {
        invalid!(topic => "Move or delete this topic's lessons first.");
    }

    topic.delete().await?;

    inertia::flash("toast", "Topic deleted.")?;

    Ok(Redirect::back())
}
