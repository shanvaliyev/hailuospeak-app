use std::collections::BTreeMap;

use laravel::db;
use laravel::prelude::*;
use laravel::time::civil::Date;
use serde::Serialize;

use crate::models::User;

/// Learners are in mainland China, so a practice day runs midnight to midnight in Beijing.
pub const TIME_ZONE: &str = "Asia/Shanghai";
pub const DAILY_GOAL: i64 = 20;

#[derive(Clone, Copy, Debug, db::FromRow)]
struct Day {
    day: Date,
    sentences: i64,
    scored: i64,
    duration_ms: i64,
    score: Option<f64>,
}

/// Every day a learner practised, and the numbers the app derives from them.
pub struct Activity {
    today: Date,
    days: BTreeMap<Date, Day>,
}

#[derive(Serialize)]
pub struct WeekDay {
    pub label: &'static str,
    pub sentences: i64,
    pub is_today: bool,
}

#[derive(Serialize)]
pub struct HeatDay {
    pub date: Date,
    pub sentences: i64,
    pub is_today: bool,
    pub is_future: bool,
}

#[derive(Default, Serialize)]
pub struct Totals {
    pub sentences: i64,
    pub seconds: i64,
    pub active_days: usize,
    pub score: Option<i64>,
}

#[derive(Serialize)]
pub struct WeekScore {
    pub week: String,
    pub score: i64,
}

impl Activity {
    pub async fn of(user: &User) -> laravel::Result<Self> {
        let user_id = user.id;
        let days = db::query!(
            "SELECT (r.recorded_at AT TIME ZONE 'UTC' AT TIME ZONE {TIME_ZONE})::date AS day,
                    COUNT(*) AS sentences,
                    COUNT(r.score) AS scored,
                    COALESCE(SUM(r.duration_ms), 0)::bigint AS duration_ms,
                    AVG(r.score)::float8 AS score
             FROM recordings r
             JOIN attempts a ON a.id = r.attempt_id
             WHERE a.user_id = {user_id}
             GROUP BY 1"
        )
        .select_as::<Day>()
        .await?;

        Ok(Self {
            today: laravel::now().in_tz(TIME_ZONE)?.date(),
            days: days.into_iter().map(|day| (day.day, day)).collect(),
        })
    }

    pub fn today(&self) -> Date {
        self.today
    }

    pub fn sentences_today(&self) -> i64 {
        self.sentences_on(self.today)
    }

    /// Consecutive practice days up to today. Yesterday's streak holds until today ends.
    pub fn streak(&self) -> u32 {
        let mut day = if self.days.contains_key(&self.today) {
            self.today
        } else {
            self.today.minus(1.day())
        };
        let mut streak = 0;
        while self.days.contains_key(&day) {
            streak += 1;
            day = day.minus(1.day());
        }

        streak
    }

    pub fn best_streak(&self) -> u32 {
        let (mut best, mut run) = (0, 0);
        let mut previous: Option<Date> = None;
        for day in self.days.keys() {
            run = if previous.is_some_and(|previous| previous.plus(1.day()) == *day) {
                run + 1
            } else {
                1
            };
            best = best.max(run);
            previous = Some(*day);
        }

        best
    }

    /// This week, Monday to Sunday.
    pub fn week(&self) -> Vec<WeekDay> {
        let monday = self.monday();

        ["M", "T", "W", "T", "F", "S", "S"]
            .into_iter()
            .enumerate()
            .map(|(offset, label)| {
                let day = monday.plus((offset as i64).days());
                WeekDay {
                    label,
                    sentences: self.sentences_on(day),
                    is_today: day == self.today,
                }
            })
            .collect()
    }

    /// One entry per day for the last `weeks` weeks, starting on a Monday and ending this Sunday.
    pub fn heatmap(&self, weeks: i64) -> Vec<HeatDay> {
        let start = self.monday().minus((weeks - 1).weeks());

        (0..weeks * 7)
            .map(|offset| {
                let date = start.plus(offset.days());
                HeatDay {
                    date,
                    sentences: self.sentences_on(date),
                    is_today: date == self.today,
                    is_future: date > self.today,
                }
            })
            .collect()
    }

    /// Totals over the last `days` days including today, or over all time.
    pub fn totals(&self, days: Option<i64>) -> Totals {
        match days {
            Some(days) => self.totals_between(self.today.minus((days - 1).days()), self.today),
            None => summarize(self.days.values()),
        }
    }

    pub fn totals_between(&self, from: Date, to: Date) -> Totals {
        summarize(self.days.range(from..=to).map(|(_, day)| day))
    }

    /// The average score of each of the last `weeks` weeks that has one, oldest first.
    pub fn weekly_scores(&self, weeks: i64) -> Vec<WeekScore> {
        let monday = self.monday();

        (0..weeks)
            .rev()
            .filter_map(|weeks_ago| {
                let start = monday.minus(weeks_ago.weeks());
                let score = self.totals_between(start, start.plus(6.days())).score?;

                Some(WeekScore {
                    week: start.format("%b %-d"),
                    score,
                })
            })
            .collect()
    }

    fn monday(&self) -> Date {
        self.today
            .minus(i64::from(self.today.weekday().to_monday_zero_offset()).days())
    }

    fn sentences_on(&self, day: Date) -> i64 {
        self.days.get(&day).map_or(0, |day| day.sentences)
    }
}

fn summarize<'a>(days: impl Iterator<Item = &'a Day>) -> Totals {
    let (mut totals, mut scored, mut score_sum) = (Totals::default(), 0, 0.0);
    for day in days {
        totals.sentences += day.sentences;
        totals.seconds += day.duration_ms / 1000;
        totals.active_days += 1;
        scored += day.scored;
        score_sum += day.score.unwrap_or_default() * day.scored as f64;
    }
    totals.score = (scored > 0).then(|| (score_sum / scored as f64).round() as i64);

    totals
}
