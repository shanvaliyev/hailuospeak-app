use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::models::{Lesson, LessonStatus};

pub async fn store(mut lesson: Lesson) -> laravel::Result<Redirect> {
    if lesson.sentence_count == 0 {
        invalid!(lesson => "Add at least one sentence before publishing.");
    }

    update!(lesson {
        status: LessonStatus::Published
    })
    .await?;

    Ok(Redirect::back())
}

pub async fn destroy(mut lesson: Lesson) -> laravel::Result<Redirect> {
    update!(lesson {
        status: LessonStatus::Draft
    })
    .await?;

    Ok(Redirect::back())
}
