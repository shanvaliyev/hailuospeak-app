import { LoaderCircle, Pause, Play, Sparkles, Upload } from 'lucide-react';
import { type MouseEvent, useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

export type TimeRange = { start: number; end: number };

/** What the timeline needs to know about a sentence: which one it is and the times typed into its row. */
export type TimedSentence = { key: string; start_seconds: string; end_seconds: string };

export type TimingNotice = { tone: 'success' | 'error'; text: string };

export function parseSeconds(value: string): number | null {
    const seconds = value === '' ? NaN : parseFloat(value);

    return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
}

/** `75.5` becomes `1:15.50`. */
export function formatClock(seconds: number | null): string {
    if (seconds === null || !Number.isFinite(seconds) || seconds < 0) {
        return '–:––.––';
    }

    const minutes = Math.floor(seconds / 60);

    return `${minutes}:${(seconds - minutes * 60).toFixed(2).padStart(5, '0')}`;
}

function range(sentence: TimedSentence): TimeRange | null {
    const start = parseSeconds(sentence.start_seconds);
    const end = parseSeconds(sentence.end_seconds);

    return start !== null && end !== null && end > start ? { start, end } : null;
}

async function decode(source: string | File): Promise<AudioBuffer> {
    const bytes = source instanceof File ? await source.arrayBuffer() : await (await fetch(source)).arrayBuffer();
    const context = new AudioContext();
    try {
        return await context.decodeAudioData(bytes);
    } finally {
        await context.close();
    }
}

/**
 * Finds where someone is speaking in a recording, so each stretch can become a sentence's start and end. Speech is
 * anything louder than a threshold set between the recording's quiet and loud levels, and a stretch ends at a quiet
 * gap of about half a second.
 */
export async function detectSpokenRanges(source: string | File): Promise<TimeRange[]> {
    const buffer = await decode(source);

    const frameSeconds = 0.02;
    const frameSize = Math.max(1, Math.floor(buffer.sampleRate * frameSeconds));
    const levels = new Float32Array(Math.ceil(buffer.length / frameSize));
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));

    for (let frame = 0; frame < levels.length; frame++) {
        const start = frame * frameSize;
        const end = Math.min(buffer.length, start + frameSize);
        let total = 0;
        for (const channel of channels) {
            for (let sample = start; sample < end; sample++) {
                total += Math.abs(channel[sample]);
            }
        }

        levels[frame] = total / ((end - start) * channels.length);
    }

    const sorted = levels.toSorted();
    const percentile = (ratio: number) => sorted[Math.floor((sorted.length - 1) * ratio)] ?? 0;
    const quiet = percentile(0.2);
    const threshold = Math.max(0.0005, quiet + (percentile(0.9) - quiet) * 0.18);
    const quietFramesNeeded = Math.ceil(0.45 / frameSeconds);

    const ranges: TimeRange[] = [];
    // A little room either side keeps a sentence's first and last sounds from being clipped.
    function add(startFrame: number, endFrame: number) {
        const start = Math.max(0, startFrame * frameSeconds - 0.08);
        const end = Math.min(buffer.duration, endFrame * frameSeconds + 0.1);
        if (end - start >= 0.25) {
            ranges.push({ start, end });
        }
    }

    let speechStart: number | null = null;
    let quietStart: number | null = null;
    for (let frame = 0; frame < levels.length; frame++) {
        if (levels[frame] >= threshold) {
            speechStart ??= frame;
            quietStart = null;
            continue;
        }
        if (speechStart === null) {
            continue;
        }

        quietStart ??= frame;
        if (frame - quietStart + 1 >= quietFramesNeeded) {
            add(speechStart, quietStart);
            speechStart = null;
            quietStart = null;
        }
    }
    if (speechStart !== null) {
        add(speechStart, quietStart ?? levels.length);
    }

    return ranges;
}

const PEAK_COUNT = 800;

/** The loudest sample of each of 800 slices of the recording, for drawing its waveform. */
function usePeaks(audioSource: string): { peaks: number[] | null; decoding: boolean } {
    const [decoded, setDecoded] = useState<{ source: string; peaks: number[] | null } | null>(null);

    useEffect(() => {
        let cancelled = false;

        void decode(audioSource)
            .then((buffer) => {
                const channel = buffer.getChannelData(0);
                const blockSize = Math.max(1, Math.floor(channel.length / PEAK_COUNT));

                return Array.from({ length: PEAK_COUNT }, (_, index) => {
                    let peak = 0;
                    const end = Math.min(channel.length, (index + 1) * blockSize);
                    for (let sample = index * blockSize; sample < end; sample++) {
                        peak = Math.max(peak, Math.abs(channel[sample]));
                    }

                    return peak;
                });
            })
            .catch(() => null)
            .then((peaks) => {
                if (!cancelled) {
                    setDecoded({ source: audioSource, peaks });
                }
            });

        return () => {
            cancelled = true;
        };
    }, [audioSource]);

    const current = decoded?.source === audioSource ? decoded : null;

    return { peaks: current?.peaks ?? null, decoding: current === null };
}

function WaveformTimeline({
    audioSource,
    duration,
    currentTime,
    sentences,
    activeKey,
    focusedKey,
    onSeek,
    onSentenceClick,
}: {
    audioSource: string;
    duration: number;
    currentTime: number;
    sentences: TimedSentence[];
    activeKey: string | null;
    focusedKey: string | null;
    onSeek: (seconds: number) => void;
    onSentenceClick: (key: string) => void;
}) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const { peaks, decoding } = usePeaks(audioSource);
    const [width, setWidth] = useState(0);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) {
            return;
        }

        const observer = new ResizeObserver((entries) => setWidth(entries[0]?.contentRect.width ?? 0));
        observer.observe(container);

        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        const canvas = canvasRef.current;
        const context = canvas?.getContext('2d');
        if (!canvas || !context || !peaks || width === 0) {
            return;
        }

        const scale = window.devicePixelRatio || 1;
        const height = 48;
        canvas.width = width * scale;
        canvas.height = height * scale;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        context.setTransform(scale, 0, 0, scale, 0, 0);
        context.clearRect(0, 0, width, height);

        const step = 4;
        const count = Math.max(1, Math.floor(width / step));
        context.fillStyle = '#c4c4c4';
        for (let bar = 0; bar < count; bar++) {
            const peak = peaks[Math.floor((bar / count) * peaks.length)] ?? 0;
            const barHeight = Math.max(1.5, Math.pow(peak, 0.85) * height * 0.85);
            context.fillRect(bar * step, (height - barHeight) / 2, 2, barHeight);
        }
    }, [peaks, width]);

    function seek(event: MouseEvent<HTMLDivElement>) {
        if (duration <= 0) {
            return;
        }

        const box = event.currentTarget.getBoundingClientRect();
        onSeek(Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)) * duration);
    }

    const hasSegments = sentences.some((sentence) => range(sentence) !== null);

    return (
        <div ref={containerRef} onClick={seek} className="relative cursor-pointer">
            <div className="relative h-12 w-full overflow-hidden rounded-md">
                <canvas ref={canvasRef} className="absolute inset-0" />
                {decoding && (
                    <div className="absolute inset-0 flex items-center justify-center text-[11px] text-muted-foreground">
                        Reading audio…
                    </div>
                )}
            </div>

            <div className="relative mt-1.5 h-6 w-full overflow-hidden rounded-md bg-foreground/[0.035]">
                {duration > 0 &&
                    sentences.map((sentence, index) => {
                        const times = range(sentence);
                        if (!times) {
                            return null;
                        }

                        const active = activeKey === sentence.key;

                        return (
                            <button
                                key={sentence.key}
                                type="button"
                                onClick={(event) => {
                                    event.stopPropagation();
                                    onSentenceClick(sentence.key);
                                    onSeek(times.start);
                                }}
                                className={cn(
                                    'absolute inset-y-0 flex items-center justify-center overflow-hidden rounded-[5px] px-1 font-mono text-[10px] font-medium tabular-nums transition-colors',
                                    active && 'ring-1 ring-primary ring-inset',
                                    focusedKey === sentence.key
                                        ? 'bg-primary text-primary-foreground'
                                        : active
                                          ? 'bg-primary/15 text-primary'
                                          : 'bg-foreground/10 text-muted-foreground hover:bg-foreground/20 hover:text-foreground',
                                )}
                                style={{
                                    left: `${(times.start / duration) * 100}%`,
                                    width: `${((times.end - times.start) / duration) * 100}%`,
                                }}
                                aria-label={`Sentence ${index + 1}, ${formatClock(times.start)} to ${formatClock(times.end)}`}
                            >
                                {index + 1}
                            </button>
                        );
                    })}

                {duration > 0 && !hasSegments && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] text-muted-foreground/60">
                        Set a sentence’s start / end to map it onto this lane
                    </div>
                )}
            </div>

            {duration > 0 && (
                <div
                    className="pointer-events-none absolute inset-y-0 w-px bg-primary"
                    style={{ left: `${(currentTime / duration) * 100}%` }}
                >
                    <div className="absolute top-0 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-primary" />
                    <div className="absolute bottom-0 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-primary" />
                </div>
            )}
        </div>
    );
}

/**
 * The lesson's one recording: a drop zone until there is a file, then a player whose waveform seeks and whose lane of
 * numbered blocks shows where each sentence sits.
 */
export function AudioBand({
    audioSource,
    audioFilename,
    uploadProgress,
    isPlaying,
    currentTime,
    duration,
    sentences,
    activeKey,
    focusedKey,
    isDetectingTiming,
    timingNotice,
    error,
    onPickFile,
    onDetectTiming,
    onTogglePlay,
    onSeek,
    onSentenceClick,
}: {
    audioSource: string | null;
    audioFilename: string | null;
    uploadProgress: number | null;
    isPlaying: boolean;
    currentTime: number;
    duration: number;
    sentences: TimedSentence[];
    activeKey: string | null;
    focusedKey: string | null;
    isDetectingTiming: boolean;
    timingNotice: TimingNotice | null;
    error?: string;
    onPickFile: (file: File | null) => void;
    onDetectTiming: () => void;
    onTogglePlay: () => void;
    onSeek: (seconds: number) => void;
    onSentenceClick: (key: string) => void;
}) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const fileInput = (
        <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(event) => onPickFile(event.target.files?.[0] ?? null)}
        />
    );

    if (!audioSource) {
        return (
            <div className="flex flex-col gap-3">
                <h2 className="text-xs font-medium text-muted-foreground">Audio</h2>
                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="group flex flex-col items-center justify-center gap-3 rounded-[14px] bg-surface px-6 py-12 text-center transition-colors hover:bg-muted"
                >
                    <span className="flex size-10 items-center justify-center rounded-full bg-background text-muted-foreground transition-colors group-hover:text-foreground">
                        <Upload className="size-4" />
                    </span>
                    <span className="flex flex-col gap-1">
                        <span className="text-sm font-medium text-foreground">Add lesson audio</span>
                        <span className="text-xs text-muted-foreground">MP3, WAV, M4A · one full track per lesson</span>
                    </span>
                </button>
                {fileInput}
                {error && <p className="text-xs text-destructive">{error}</p>}
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-2 rounded-[14px] border border-line bg-white p-3">
            <div className="flex items-center gap-4">
                <button
                    type="button"
                    onClick={onTogglePlay}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-all hover:scale-[1.02] active:scale-[0.98]"
                >
                    {isPlaying ? (
                        <Pause className="size-5 fill-current" />
                    ) : (
                        <Play className="size-5 translate-x-px fill-current" />
                    )}
                </button>

                <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
                    <WaveformTimeline
                        audioSource={audioSource}
                        duration={duration}
                        currentTime={currentTime}
                        sentences={sentences}
                        activeKey={activeKey}
                        focusedKey={focusedKey}
                        onSeek={onSeek}
                        onSentenceClick={onSentenceClick}
                    />
                    <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground tabular-nums">
                        <span>{formatClock(currentTime)}</span>
                        <span className="flex items-center gap-3">
                            {audioFilename && <span className="max-w-56 truncate font-sans">{audioFilename}</span>}
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="font-sans text-foreground/70 underline-offset-2 hover:text-primary hover:underline"
                            >
                                Replace
                            </button>
                            {fileInput}
                            <span>{duration > 0 ? formatClock(duration) : '–:––.––'}</span>
                        </span>
                    </div>
                </div>
            </div>

            <div className="flex items-center justify-between gap-4 border-t px-1 pt-2">
                <p
                    className={cn(
                        'text-[11px] leading-relaxed text-muted-foreground',
                        timingNotice?.tone === 'success' && 'text-primary',
                        (error !== undefined || timingNotice?.tone === 'error') && 'text-destructive',
                    )}
                >
                    {error ?? timingNotice?.text ?? 'Auto-time splits speech at quiet gaps of about half a second.'}
                </p>
                <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={isDetectingTiming}
                    onClick={onDetectTiming}
                    className="shrink-0"
                >
                    {isDetectingTiming ? (
                        <LoaderCircle className="animate-spin" data-icon="inline-start" />
                    ) : (
                        <Sparkles data-icon="inline-start" />
                    )}
                    {isDetectingTiming ? 'Listening…' : 'Auto-time'}
                </Button>
            </div>

            {uploadProgress !== null && (
                <div className="flex items-center gap-3">
                    <Progress value={uploadProgress} className="flex-1" />
                    <span className="text-[11px] text-muted-foreground tabular-nums">Uploading {uploadProgress}%</span>
                </div>
            )}
        </div>
    );
}
