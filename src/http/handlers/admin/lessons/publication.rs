use laravel::inertia;
use laravel::model::update;
use laravel::prelude::*;
use laravel::validation::invalid;

use crate::models::{Lesson, LessonStatus, Sentence};

pub async fn store(mut lesson: Lesson) -> laravel::Result<Redirect> {
    if lesson.sentence_count == 0 {
        invalid!(lesson => "Add at least one sentence before publishing.");
    }
    if lesson.audio_path.is_none() {
        invalid!(lesson => "Add the lesson audio before publishing.");
    }
    let untimed = lesson
        .sentences()
        .filter(Sentence::start_seconds.is_null() | Sentence::end_seconds.is_null())
        .exists()
        .await?;
    if untimed {
        invalid!(lesson => "Set a start and an end time on every sentence before publishing.");
    }

    update!(lesson {
        status: LessonStatus::Published
    })
    .await?;

    inertia::flash("toast", format!("“{}” is now live.", lesson.title))?;

    Ok(Redirect::back())
}

pub async fn destroy(mut lesson: Lesson) -> laravel::Result<Redirect> {
    update!(lesson {
        status: LessonStatus::Draft
    })
    .await?;

    inertia::flash("toast", format!("“{}” moved to draft.", lesson.title))?;

    Ok(Redirect::back())
}
