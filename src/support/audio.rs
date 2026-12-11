use std::io::Cursor;

use laravel::prelude::*;
use rubato::audioadapter_buffers::direct::InterleavedSlice;
use rubato::{Fft, FixedSync, Resampler};
use symphonia::core::audio::sample::Sample;
use symphonia::core::codecs::audio::AudioDecoderOptions;
use symphonia::core::codecs::registry::CodecRegistry;
use symphonia::core::errors::Error as DecodeError;
use symphonia::core::formats::{FormatOptions, FormatReader, TrackType};
use symphonia::core::io::MediaSourceStream;
use symphonia::default::codecs::AacDecoder;
use symphonia::default::formats::{IsoMp4Reader, MkvReader, OggReader};
use symphonia_opus::OpusDecoder;

/// The sample rate the speech model listens at.
pub const SAMPLE_RATE: usize = 16_000;

/// The longest take the recordings handler accepts. Anything a file holds past it is left unheard.
const LONGEST_TAKE_SECONDS: usize = 120;

/// Decodes what a browser records (Opus in WebM or Ogg, AAC in MP4) into mono samples at [`SAMPLE_RATE`].
pub fn decode(recording: &[u8]) -> laravel::Result<Vec<f32>> {
    let source = MediaSourceStream::new(Box::new(Cursor::new(recording)), Default::default());
    let options = FormatOptions::default();
    let mut format: Box<dyn FormatReader + '_> = match recording {
        [0x1A, 0x45, 0xDF, 0xA3, ..] => Box::new(MkvReader::try_new(source, options)?),
        [b'O', b'g', b'g', b'S', ..] => Box::new(OggReader::try_new(source, options)?),
        [_, _, _, _, b'f', b't', b'y', b'p', ..] => Box::new(IsoMp4Reader::try_new(source, options)?),
        _ => return Err(laravel::Error::msg("the recording isn't WebM, Ogg or MP4")),
    };

    let track = format
        .default_track(TrackType::Audio)
        .ok_or_else(|| laravel::Error::msg("the recording has no audio track"))?;
    let track_id = track.id;
    let parameters = track
        .codec_params
        .as_ref()
        .and_then(|parameters| parameters.audio())
        .ok_or_else(|| laravel::Error::msg("the recording's audio track doesn't say how it's encoded"))?;

    let mut codecs = CodecRegistry::new();
    codecs.register_audio_decoder::<AacDecoder>();
    codecs.register_audio_decoder::<OpusDecoder>();
    let mut decoder = codecs
        .make_audio_decoder(parameters, &AudioDecoderOptions::default())
        .context("the recording's audio is neither Opus nor AAC")?;

    let (mut samples, mut rate) = (Vec::new(), SAMPLE_RATE);
    let mut interleaved = Vec::new();
    while samples.len() < rate * LONGEST_TAKE_SECONDS {
        let Some(packet) = format.next_packet().context("the recording is cut short")? else {
            break;
        };
        if packet.track_id != track_id {
            continue;
        }

        let decoded = match decoder.decode(&packet) {
            Ok(decoded) => decoded,
            // A damaged packet costs a few milliseconds of sound; the rest of the take is still worth hearing...
            Err(DecodeError::DecodeError(_)) => continue,
            Err(error) => return Err(error).context("the recording can't be decoded"),
        };
        let channels = decoded.spec().channels().count();
        rate = decoded.spec().rate() as usize;
        interleaved.resize(decoded.samples_interleaved(), f32::MID);
        decoded.copy_to_slice_interleaved(&mut interleaved);
        samples.extend(
            interleaved
                .chunks_exact(channels)
                .map(|frame| frame.iter().sum::<f32>() / channels as f32),
        );
    }

    resample(samples, rate)
}

fn resample(samples: Vec<f32>, rate: usize) -> laravel::Result<Vec<f32>> {
    if rate == SAMPLE_RATE || samples.is_empty() {
        return Ok(samples);
    }

    let mut resampler = Fft::<f32>::new(rate, SAMPLE_RATE, 1024, 1, FixedSync::Both)?;
    let input = InterleavedSlice::new(&samples, 1, samples.len())?;

    Ok(resampler.process_all(&input, samples.len(), None)?.take_data())
}
