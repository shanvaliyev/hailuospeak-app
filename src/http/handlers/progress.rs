use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::models::{Attempt, Difficulty, Recording, User};
use crate::support::activity::{Activity, DAILY_GOAL};

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Range {
    Week,
    Month,
    #[default]
    All,
}

#[laravel::query]
pub struct ProgressFilters {
    #[default]
    pub range: Range,
}

/// One attempt at a lesson, as the history list shows it.
#[derive(Serialize, db::FromRow)]
struct HistoryEntry {
    id: i64,
    lesson_id: i64,
    title: String,
    difficulty: Difficulty,
    sentence_count: i32,
    started_at: Timestamp,
    completed_at: Option<Timestamp>,
    recorded: i32,
    score: Option<i32>,
    seconds: i32,
}

pub async fn show(
    Authenticated(user): Authenticated<User>,
    Query(filters): Query<ProgressFilters>,
) -> laravel::Result<Page> {
    let activity = Activity::of(&user).await?;
    let all_time = activity.totals(None);
    let totals = match filters.range {
        Range::Week => activity.totals(Some(7)),
        Range::Month => activity.totals(Some(30)),
        Range::All => activity.totals(None),
    };
    let score_last_month = activity
        .totals_between(activity.today().minus(59.days()), activity.today().minus(30.days()))
        .score;
    let score_change = activity
        .totals(Some(30))
        .score
        .zip(score_last_month)
        .map(|(now, before)| now - before);

    let finished_lessons = user
        .attempts()
        .filter(Attempt::completed_at.is_not_null())
        .count()
        .await?;
    let has_perfect_echo = Recording::query()
        .has_where(Recording::attempt, Attempt::user_id.eq(user.id))
        .filter(Recording::score.eq(100))
        .exists()
        .await?;
    let stickers = [
        ("first_echo", "First echo", all_time.sentences >= 1),
        ("week", "Week of echoes", activity.best_streak() >= 7),
        ("hundred", "100 sentences", all_time.sentences >= 100),
        ("thousand", "1,000 sentences", all_time.sentences >= 1000),
        ("lesson", "First lesson done", finished_lessons >= 1),
        ("perfect", "Perfect 100", has_perfect_echo),
    ]
    .map(|(key, name, earned)| json!({ "key": key, "name": name, "earned": earned }));

    let user_id = user.id;
    let history = db::query!(
        "SELECT a.id, a.lesson_id, l.title, l.difficulty, l.sentence_count, a.started_at, a.completed_at,
                COUNT(r.id)::int AS recorded,
                ROUND(AVG(r.score))::int AS score,
                (COALESCE(SUM(r.duration_ms), 0) / 1000)::int AS seconds
         FROM attempts a
         JOIN lessons l ON l.id = a.lesson_id
         LEFT JOIN recordings r ON r.attempt_id = a.id
         WHERE a.user_id = {user_id}
         GROUP BY a.id, l.id
         HAVING COUNT(r.id) > 0
         ORDER BY a.started_at DESC
         LIMIT 30"
    )
    .select_as::<HistoryEntry>()
    .await?;

    Ok(inertia::render(
        "Progress/Show",
        props! {
            range => filters.range,
            totals,
            score_change,
            sentences_all_time => all_time.sentences,
            member_since => user.created_at,
            streak => activity.streak(),
            best_streak => activity.best_streak(),
            daily_goal => DAILY_GOAL,
            heatmap => activity.heatmap(20),
            weekly_scores => activity.weekly_scores(12),
            stickers,
            history,
        },
    ))
}
