use serde::Deserialize;

use crate::models::{WordScore, WordStatus};

/// A word the speech service heard, with its pronunciation confidence from 0 to 1.
#[derive(Clone, Debug, Deserialize)]
pub struct SpokenWord {
    pub text: String,
    pub score: f64,
}

/// Scores every word of the sentence against what the learner said.
///
/// Words are matched in order. An expected word nobody heard is missed, unless something else was
/// heard in its place, which makes it a mispronunciation.
pub fn score_words(sentence: &str, spoken: &[SpokenWord]) -> Vec<WordScore> {
    let expected: Vec<&str> = sentence.split_whitespace().collect();
    let wanted: Vec<String> = expected.iter().map(|word| normalize(word)).collect();
    let heard: Vec<String> = spoken.iter().map(|word| normalize(&word.text)).collect();

    let mut words = Vec::with_capacity(expected.len());
    let (mut next_expected, mut next_heard) = (0, 0);
    let matches = matched_pairs(&wanted, &heard).into_iter().map(Some).chain([None]);

    for pair in matches {
        let (gap_end, heard_end) = pair.unwrap_or((expected.len(), spoken.len()));
        let heard_instead = heard_end - next_heard;

        for (offset, index) in (next_expected..gap_end).enumerate() {
            let status = if offset < heard_instead {
                WordStatus::Wrong
            } else {
                WordStatus::Missed
            };
            words.push(WordScore {
                text: expected[index].to_owned(),
                status,
                score: None,
            });
        }

        let Some((index, heard_index)) = pair else { break };
        let score = spoken[heard_index].score;
        words.push(WordScore {
            text: expected[index].to_owned(),
            status: status_for(score),
            score: Some(score),
        });
        (next_expected, next_heard) = (index + 1, heard_index + 1);
    }

    words
}

/// The sentence's score from 0 to 100: the mean over its words, where unheard words count as zero.
pub fn sentence_score(words: &[WordScore]) -> Option<i32> {
    if words.is_empty() {
        return None;
    }

    let total: f64 = words.iter().filter_map(|word| word.score).sum();

    Some((total / words.len() as f64 * 100.0).round().clamp(0.0, 100.0) as i32)
}

fn status_for(score: f64) -> WordStatus {
    if score >= 0.65 {
        WordStatus::Correct
    } else if score >= 0.4 {
        WordStatus::Weak
    } else {
        WordStatus::Wrong
    }
}

fn normalize(word: &str) -> String {
    word.to_lowercase()
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '\'')
        .collect()
}

/// The longest common subsequence of the two word lists, as ascending index pairs.
fn matched_pairs(wanted: &[String], heard: &[String]) -> Vec<(usize, usize)> {
    let is_match = |i: usize, j: usize| !wanted[i].is_empty() && wanted[i] == heard[j];

    let mut lengths = vec![vec![0_usize; heard.len() + 1]; wanted.len() + 1];
    for i in 1..=wanted.len() {
        for j in 1..=heard.len() {
            lengths[i][j] = if is_match(i - 1, j - 1) {
                lengths[i - 1][j - 1] + 1
            } else {
                lengths[i - 1][j].max(lengths[i][j - 1])
            };
        }
    }

    let mut pairs = Vec::new();
    let (mut i, mut j) = (wanted.len(), heard.len());
    while i > 0 && j > 0 {
        if is_match(i - 1, j - 1) {
            pairs.push((i - 1, j - 1));
            (i, j) = (i - 1, j - 1);
        } else if lengths[i][j - 1] >= lengths[i - 1][j] {
            j -= 1;
        } else {
            i -= 1;
        }
    }
    pairs.reverse();

    pairs
}
