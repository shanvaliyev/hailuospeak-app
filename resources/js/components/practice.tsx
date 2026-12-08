import { Pause, Play, Star } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { cn } from '@/lib/utils';
import type { Recording, Sentence, WordScore } from '@/types';

export type Clip =
    | { src: string; start: number | null; end: number | null; seconds?: number; rate?: number }
    | { say: string; rate?: number };

/** The model reading of a sentence: its slice of the lesson audio, or the browser's voice when a lesson has none. */
export function originalClip(sentence: Sentence, hasAudio: boolean, rate = 1): Clip {
    return hasAudio
        ? {
              src: `/lessons/${sentence.lesson_id}/audio`,
              start: sentence.start_seconds,
              end: sentence.end_seconds,
              rate,
          }
        : { say: sentence.english_text, rate };
}

/** The learner's own take. Recording a sentence again keeps the same URL, so the timestamp busts the cache. */
export function takeClip(recording: Recording): Clip {
    return {
        src: `/recordings/${recording.id}/audio?v=${encodeURIComponent(recording.recorded_at)}`,
        start: null,
        end: null,
        seconds: recording.duration_ms / 1000,
    };
}

/** How long the model reading lasts, when the lesson audio says. */
export function originalSeconds(sentence: Sentence, hasAudio: boolean): number | null {
    if (!hasAudio || sentence.start_seconds === null || sentence.end_seconds === null) {
        return null;
    }

    return sentence.end_seconds - sentence.start_seconds;
}

/** Plays one clip at a time and reports which one, by the key it was started with. */
export function usePlayer() {
    const audio = useRef<HTMLAudioElement | null>(null);
    const frame = useRef(0);
    const session = useRef(0);
    const [playing, setPlaying] = useState<string | null>(null);
    const [progress, setProgress] = useState(0);

    const stop = useCallback(() => {
        session.current += 1;
        cancelAnimationFrame(frame.current);
        audio.current?.pause();
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
        setPlaying(null);
        setProgress(0);
    }, []);

    /** `quiet` is for playback nobody asked for, which browsers may refuse without it being an error. */
    const play = useCallback(
        (key: string, clip: Clip, quiet = false) => {
            stop();
            const mine = session.current;
            const fail = () => {
                if (session.current !== mine) {
                    return;
                }
                stop();
                if (!quiet) {
                    toast.error("That audio couldn't be played.");
                }
            };
            setPlaying(key);

            if ('say' in clip) {
                if (!('speechSynthesis' in window)) {
                    fail();
                    return;
                }

                const utterance = new SpeechSynthesisUtterance(clip.say);
                utterance.lang = 'en-US';
                utterance.rate = clip.rate ?? 1;
                utterance.onend = () => session.current === mine && stop();
                utterance.onerror = fail;
                window.speechSynthesis.speak(utterance);

                return;
            }

            const element = (audio.current ??= new Audio());
            const start = clip.start ?? 0;
            const tick = () => {
                if (session.current !== mine) {
                    return;
                }
                if (element.ended || (clip.end !== null && element.currentTime >= clip.end)) {
                    stop();
                    return;
                }

                const length =
                    clip.end !== null
                        ? clip.end - start
                        : Number.isFinite(element.duration)
                          ? element.duration - start
                          : clip.seconds;
                if (length) {
                    setProgress(Math.min((element.currentTime - start) / length, 1));
                }
                frame.current = requestAnimationFrame(tick);
            };
            const begin = () => {
                if (session.current !== mine) {
                    return;
                }
                element.currentTime = start;
                element.playbackRate = clip.rate ?? 1;
                void element.play().then(() => {
                    frame.current = requestAnimationFrame(tick);
                }, fail);
            };

            element.onerror = fail;
            if (element.src !== new URL(clip.src, window.location.href).href) {
                element.src = clip.src;
            }
            if (element.readyState >= HTMLMediaElement.HAVE_METADATA) {
                begin();
            } else {
                element.onloadedmetadata = begin;
            }
        },
        [stop],
    );

    useEffect(() => stop, [stop]);

    return { playing, progress, play, stop };
}

export interface Take {
    audio: File;
    durationMs: number;
}

const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];

/** Records the microphone between `start` and `stop`. The stream stays open until the page is left. */
export function useRecorder() {
    const stream = useRef<MediaStream | null>(null);
    const recorder = useRef<MediaRecorder | null>(null);
    const held = useRef(false);
    const began = useRef(0);
    const [recording, setRecording] = useState(false);

    useEffect(() => () => stream.current?.getTracks().forEach((track) => track.stop()), []);

    async function start() {
        if (held.current) {
            return;
        }
        held.current = true;

        try {
            stream.current ??= await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch {
            held.current = false;
            toast.error('Allow microphone access in your browser to record your echo.');
            return;
        }
        // The learner let go while the browser was still asking for the microphone.
        if (!held.current) {
            return;
        }

        const mimeType = MIME_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
        recorder.current = new MediaRecorder(stream.current, mimeType ? { mimeType } : undefined);
        recorder.current.start();
        began.current = performance.now();
        setRecording(true);
    }

    function stop(): Promise<Take | null> {
        held.current = false;
        const active = recorder.current;
        recorder.current = null;
        setRecording(false);
        if (!active) {
            return Promise.resolve(null);
        }

        return new Promise((resolve) => {
            const chunks: Blob[] = [];
            const durationMs = Math.round(performance.now() - began.current);

            active.ondataavailable = (event) => chunks.push(event.data);
            active.onstop = () => {
                const type = active.mimeType || 'audio/webm';
                const extension = type.includes('mp4') ? 'm4a' : 'webm';

                resolve({ audio: new File(chunks, `take.${extension}`, { type }), durationMs });
            };
            active.stop();
        });
    }

    return { recording, start, stop };
}

const BARS = Array.from({ length: 44 }, (_, index) =>
    Math.round(28 + Math.abs(Math.sin(index * 0.55) * 0.6 + Math.sin(index * 1.9 + 1) * 0.4) * 72),
);

/** A decorative waveform that fills as the clip plays. `progress` is null while nothing plays. */
export function Waveform({ progress, className }: { progress: number | null; className?: string }) {
    return (
        <span
            className={cn('flex h-7 min-w-0 grow items-center gap-[3px] overflow-hidden', className)}
            aria-hidden="true"
        >
            {BARS.map((height, index) => (
                <span
                    key={index}
                    className={cn(
                        'w-[3px] shrink-0 grow rounded-full bg-current',
                        progress !== null && index / BARS.length >= progress && 'opacity-30',
                    )}
                    style={{ height: `${height}%` }}
                />
            ))}
        </span>
    );
}

const UNDERLINES: Record<WordScore['status'], string> = {
    correct: 'decoration-good',
    weak: 'decoration-weak',
    wrong: 'decoration-bad',
    missed: 'decoration-bad',
};

/** The sentence with each word underlined by how it landed. A take nobody scored shows the plain sentence. */
export function ScoredWords({ text, words, className }: { text: string; words: WordScore[]; className?: string }) {
    if (words.length === 0) {
        return <p className={className}>{text}</p>;
    }

    return (
        <p className={cn('flex flex-wrap gap-x-[0.3em]', className)}>
            {words.map((word, index) => (
                <span
                    key={index}
                    className={cn(
                        'underline [text-decoration-skip-ink:none]',
                        UNDERLINES[word.status],
                        word.status === 'missed' && 'text-[#9a9a9a]',
                    )}
                >
                    {word.text}
                </span>
            ))}
        </p>
    );
}

export function Stars({ score, className }: { score: number; className?: string }) {
    const filled = Math.round(score / 20);

    return (
        <span className={cn('flex gap-1', className)} role="img" aria-label={`${filled} of 5 stars`}>
            {Array.from({ length: 5 }, (_, index) => (
                <Star
                    key={index}
                    className={cn('size-7', index < filled ? 'fill-primary text-primary' : 'fill-line text-line')}
                />
            ))}
        </span>
    );
}

/** One voice's reading of the sentence: a play button, its waveform and how long it runs. */
export function PlaybackRow({
    label,
    tone,
    playing,
    progress,
    seconds,
    onToggle,
}: {
    label: string;
    tone: 'listen' | 'ink';
    playing: boolean;
    progress: number;
    seconds: number | null;
    onToggle: () => void;
}) {
    return (
        <div className={cn('flex items-center gap-3', tone === 'listen' ? 'text-listen' : 'text-ink')}>
            <span className="w-14 shrink-0 truncate text-sm font-bold">{label}</span>
            <button
                type="button"
                onClick={onToggle}
                aria-label={playing ? `Stop ${label}` : `Play ${label}`}
                className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-full text-white',
                    tone === 'listen' ? 'bg-listen' : 'bg-ink',
                )}
            >
                {playing ? <Pause className="size-3 fill-current" /> : <Play className="size-3 fill-current" />}
            </button>
            <Waveform progress={playing && progress > 0 ? progress : null} className={cn(playing && 'animate-pulse')} />
            <span className="w-9 shrink-0 text-right text-xs text-muted-foreground">
                {seconds !== null && `${seconds.toFixed(1)}s`}
            </span>
        </div>
    );
}

/** The words of a take that didn't land, in sentence order. */
export function wordsToTune(words: WordScore[]): string[] {
    return words.filter((word) => word.status !== 'correct').map((word) => word.text.replace(/[^\p{L}\p{N}']/gu, ''));
}
