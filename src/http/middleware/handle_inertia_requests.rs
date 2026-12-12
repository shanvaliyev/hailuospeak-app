use laravel::inertia::{self, Props, props};
use laravel::prelude::*;
use serde::Serialize;
use serde_json::json;

use crate::models::{Lesson, Level, Subtopic, Topic, User};

pub struct HandleInertiaRequests;

/// What every page may know about the person looking at it.
#[derive(Serialize)]
struct CurrentUser {
    id: i64,
    name: String,
    phone_number: String,
    level: Level,
    is_admin: bool,
    has_full_access: bool,
}

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;
        let user = user.map(|user| CurrentUser {
            id: user.id,
            phone_number: user.masked_phone_number(),
            level: user.level,
            is_admin: user.is_admin(),
            has_full_access: user.is_admin() || user.has_active_access(),
            name: user.name,
        });

        Ok(props! {
            name => laravel::config().app.name.clone(),
            auth => json!({ "user": user }),
            topics => inertia::lazy(async || {
                Topic::query()
                    .with(Topic::subtopics.query(|subtopics| subtopics.order_by(Subtopic::position).order_by(Subtopic::id)))
                    .with_count(Topic::lessons.query(|lessons| lessons.filter(Lesson::is_published())))
                    .order_by(Topic::position)
                    .get()
                    .await
            }),
        })
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
