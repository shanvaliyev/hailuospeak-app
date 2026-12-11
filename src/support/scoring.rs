use crate::models::{WordScore, WordStatus};
use crate::services::speech::Hearing;

/// Scores every word of the sentence by how clearly the learner was heard saying it.
///
/// A word with nothing to pronounce, like "502" or a dash, is correct and has no score.
pub fn score_words(sentence: &str, hearing: &Hearing) -> Vec<WordScore> {
    let words: Vec<&str> = sentence.split_whitespace().collect();

    words
        .iter()
        .zip(hearing.follow(&words))
        .map(|(text, clarity)| WordScore {
            text: (*text).to_owned(),
            status: clarity.map_or(WordStatus::Correct, status_for),
            score: clarity.map(|clarity| (clarity * 100.0).round() / 100.0),
        })
        .collect()
}

/// The sentence's score from 0 to 100: the mean over its scored words.
pub fn sentence_score(words: &[WordScore]) -> Option<i32> {
    let scores: Vec<f64> = words.iter().filter_map(|word| word.score).collect();
    if scores.is_empty() {
        return None;
    }

    let mean = scores.iter().sum::<f64>() / scores.len() as f64;

    Some((mean * 100.0).round().clamp(0.0, 100.0) as i32)
}

/// Clarity is roughly the share of a word's letters that were heard, so a word nobody heard a letter of is missed.
fn status_for(clarity: f64) -> WordStatus {
    if clarity >= 0.65 {
        WordStatus::Correct
    } else if clarity >= 0.4 {
        WordStatus::Weak
    } else if clarity >= 0.1 {
        WordStatus::Wrong
    } else {
        WordStatus::Missed
    }
}
