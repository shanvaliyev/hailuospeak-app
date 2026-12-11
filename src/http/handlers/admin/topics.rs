pub mod position;
pub mod publication;

use laravel::inertia::{self, Page, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::models::Topic;

#[laravel::input(fills = Topic)]
#[validate(authenticated)]
pub struct TopicForm {
    #[validate(required, max_length(60))]
    pub name: String,
    #[validate(max_length(255))]
    pub description: Option<String>,
    #[validate(
        required,
        one_of("clock", "briefcase", "plane", "coffee", "message", "book", "tv", "heart", "home")
    )]
    pub icon: String,
    #[validate(required, one_of("blue", "green", "pink", "gray"))]
    pub tint: String,
}

pub async fn index() -> laravel::Result<Page> {
    let admin_topics = Topic::query()
        .with_count(Topic::lessons)
        .order_by(Topic::position)
        .get()
        .await?;

    Ok(inertia::render("Admin/Topics/Index", props! { admin_topics }))
}

pub async fn store(Valid(form): Valid<TopicForm>) -> laravel::Result<Redirect> {
    let position = Topic::query().max(Topic::position).await?.unwrap_or(0) + 1;

    create!(Topic { position, ..form }).await?;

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
