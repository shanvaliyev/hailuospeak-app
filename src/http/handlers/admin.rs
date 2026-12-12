pub mod collections;
pub mod lessons;
pub mod subtopics;
pub mod topics;

/// Where a dragged lesson, topic, subtopic, or collection was dropped, counting from 1.
#[laravel::input]
#[validate(authenticated)]
pub struct NewPosition {
    #[validate(required, min_value(1))]
    pub position: usize,
}

/// The order of `ids` once `id` has moved to the 1-based `position`.
pub fn reordered(mut ids: Vec<i64>, id: i64, position: usize) -> Vec<i64> {
    ids.retain(|other| *other != id);
    ids.insert(position.saturating_sub(1).min(ids.len()), id);

    ids
}
