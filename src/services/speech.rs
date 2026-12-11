use std::num::NonZero;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, PoisonError};
use std::thread;

use laravel::container::singleton;
use laravel::http::UploadedFile;
use laravel::task;
use ort::logging::LogLevel;
use ort::session::Session;
use ort::value::TensorRef;

use crate::support::audio::{self, SAMPLE_RATE};

/// The model's file under a Hugging Face endpoint, pinned to a revision, and the SHA-256 it must hash to.
pub const MODEL_SOURCE: &str =
    "Xenova/wav2vec2-base-960h/resolve/a19f851b3d42865797e410752b4c570c871e4825/onnx/model.onnx";
pub const MODEL_SHA256: &str = "e46614273f03ff4b87923a965e417fa72004825522cb007c9c25633b8475490d";

/// The model's vocabulary: silence, the gap between two words, then one token per letter.
const BLANK: usize = 0;
const WORD_BREAK: usize = 4;
const FIRST_LETTER: usize = 5;
const LETTERS: &str = "ETAONIHSRDLUMWCFGYPBVK'XJQZ";
const TOKENS: usize = FIRST_LETTER + LETTERS.len();

/// The model hears one frame every 20 ms and needs 25 ms of sound to hear anything.
const FRAME: usize = SAMPLE_RATE / 50;
const SHORTEST_SOUND: usize = SAMPLE_RATE / 40;

/// The model's memory grows with what it hears at once, so a long take is heard in windows. A second on each side
/// of a window is only context for the frames between.
const WINDOW: usize = 10 * SAMPLE_RATE;
const MARGIN: usize = SAMPLE_RATE;

/// How likely each token is in one frame, as log-probabilities.
type Frame = [f32; TOKENS];

/// wav2vec2, an acoustic model that hears which letter is being said at each moment of a recording.
pub struct Speech {
    model: Arc<Mutex<Session>>,
}

#[singleton]
async fn speech() -> laravel::Result<Speech> {
    let path = Speech::model_path();

    task::spawn_blocking(move || Speech::load(&path)).await?
}

impl Speech {
    /// Where `speech:install` puts the model.
    pub fn model_path() -> PathBuf {
        laravel::config().app.storage_path("app/speech/wav2vec2-base-960h.onnx")
    }

    fn load(path: &Path) -> laravel::Result<Self> {
        if !path.exists() {
            return Err(laravel::Error::msg(
                "the speech model isn't installed: run `laravel speech:install`",
            ));
        }

        let open = || -> ort::Result<Session> {
            let environment = ort::init().build()?;
            // ONNX Runtime narrates every allocation at the info level...
            environment.set_log_level(LogLevel::Warning);

            // ...and counts only physical cores, which is half the processors of a cloud machine.
            let threads = thread::available_parallelism().map_or(1, NonZero::get);

            Session::builder(&environment)?
                .with_intra_threads(threads)?
                .commit_from_file(path)
        };

        Ok(Self {
            model: Arc::new(Mutex::new(open()?)),
        })
    }

    /// Listens to a learner's recording.
    pub async fn hear(&self, recording: &UploadedFile) -> laravel::Result<Hearing> {
        let recording = recording.bytes().await?;
        let model = Arc::clone(&self.model);

        task::spawn_blocking(move || {
            let samples = normalize(audio::decode(&recording)?);
            // One take at a time: the model already spreads a take over every core...
            let mut model = model.lock().unwrap_or_else(PoisonError::into_inner);

            Ok(Hearing {
                frames: listen(&mut model, &samples)?,
            })
        })
        .await?
    }
}

/// What the model heard in a recording, frame by frame.
pub struct Hearing {
    frames: Vec<Frame>,
}

impl Hearing {
    /// Follows the words through the recording, in order, and tells how clearly each was heard, from 0 to 1.
    ///
    /// A word without letters, like "502" or a dash, has nothing the model can hear and gets `None`.
    pub fn follow(&self, words: &[&str]) -> Vec<Option<f64>> {
        let mut tokens = Vec::new();
        let mut spans = Vec::with_capacity(words.len());
        for word in words {
            let letters = spell(word);
            if letters.is_empty() {
                spans.push(None);
                continue;
            }
            if !tokens.is_empty() {
                tokens.push(WORD_BREAK);
            }
            spans.push(Some(tokens.len()..tokens.len() + letters.len()));
            tokens.extend(letters);
        }

        let Some(heard_at) = self.fit(&tokens) else {
            return spans.into_iter().map(|span| span.map(|_| 0.0)).collect();
        };
        let likelihood = |at: usize| f64::from(self.frames[heard_at[at]][tokens[at]].exp());

        spans
            .into_iter()
            .map(|span| {
                let span = span?;
                let letters = span.len() as f64;

                Some(span.map(likelihood).sum::<f64>() / letters)
            })
            .collect()
    }

    /// The frame where each token is heard best with the tokens kept in order. `None` when the recording is too
    /// short to hold them all.
    ///
    /// This is CTC forced alignment. Every token takes one frame, the model is expected to hear silence in the
    /// frames between two tokens, and the tokens may begin and end anywhere in the recording.
    fn fit(&self, tokens: &[usize]) -> Option<Vec<usize>> {
        let (frames, count) = (self.frames.len(), tokens.len());
        if frames < count {
            return None;
        }

        // best[at(t, j)] is the likeliest way to hear the first j tokens within the first t frames...
        let at = |frame: usize, token: usize| frame * (count + 1) + token;
        let mut best = vec![f32::NEG_INFINITY; (frames + 1) * (count + 1)];
        for t in 0..=frames {
            best[at(t, 0)] = 0.0;
        }
        for (t, frame) in self.frames.iter().enumerate() {
            for j in 1..=count.min(t + 1) {
                let waited = best[at(t, j)] + frame[BLANK];
                let heard = best[at(t, j - 1)] + frame[tokens[j - 1]];
                best[at(t + 1, j)] = waited.max(heard);
            }
        }

        let end = (count..=frames).max_by(|a, b| best[at(*a, count)].total_cmp(&best[at(*b, count)]))?;
        let mut heard_at = vec![0; count];
        let (mut t, mut j) = (end, count);
        while j > 0 {
            t -= 1;
            let waited = best[at(t, j)] + self.frames[t][BLANK];
            let heard = best[at(t, j - 1)] + self.frames[t][tokens[j - 1]];
            if heard >= waited {
                j -= 1;
                heard_at[j] = t;
            }
        }

        Some(heard_at)
    }
}

/// The word's letters as tokens. Anything the model has no token for, like digits and punctuation, is left out.
fn spell(word: &str) -> Vec<usize> {
    word.trim_matches(|c: char| !c.is_alphanumeric())
        .chars()
        .filter_map(|c| {
            let letter = if c == '’' { '\'' } else { c.to_ascii_uppercase() };

            LETTERS.find(letter).map(|index| FIRST_LETTER + index)
        })
        .collect()
}

/// The model was trained on recordings scaled to zero mean and unit variance.
fn normalize(mut samples: Vec<f32>) -> Vec<f32> {
    let count = samples.len().max(1) as f32;
    let mean = samples.iter().sum::<f32>() / count;
    let variance = samples.iter().map(|sample| (sample - mean).powi(2)).sum::<f32>() / count;
    let deviation = (variance + 1e-7).sqrt();
    for sample in &mut samples {
        *sample = (*sample - mean) / deviation;
    }

    samples
}

fn listen(model: &mut Session, samples: &[f32]) -> laravel::Result<Vec<Frame>> {
    let mut frames = Vec::new();
    if samples.len() < SHORTEST_SOUND {
        return Ok(frames);
    }

    for start in (0..).step_by(WINDOW - 2 * MARGIN) {
        let end = (start + WINDOW).min(samples.len());
        let heard = run(model, &samples[start..end])?;
        let from = if start == 0 { 0 } else { MARGIN / FRAME };

        if end == samples.len() {
            frames.extend_from_slice(&heard[from..]);
            break;
        }
        frames.extend_from_slice(&heard[from..(WINDOW - MARGIN) / FRAME]);
    }

    Ok(frames)
}

fn run(model: &mut Session, samples: &[f32]) -> laravel::Result<Vec<Frame>> {
    let input = TensorRef::from_array_view(([1, samples.len()], samples))?;
    let outputs = model.run(ort::inputs!["input_values" => input])?;
    let (_, logits) = outputs["logits"].try_extract_tensor::<f32>()?;

    Ok(logits.as_chunks().0.iter().map(log_likelihoods).collect())
}

fn log_likelihoods(logits: &[f32; TOKENS]) -> Frame {
    let highest = logits.iter().copied().fold(f32::NEG_INFINITY, f32::max);
    let total = highest + logits.iter().map(|logit| (logit - highest).exp()).sum::<f32>().ln();

    std::array::from_fn(|token| logits[token] - total)
}
