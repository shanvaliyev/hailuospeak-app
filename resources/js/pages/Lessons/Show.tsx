import { Link, router, useHttp } from '@inertiajs/react';
import { ArrowRight, LoaderCircle, Mic, Pause, Play, RotateCw, TextAlignStart, X } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { ScoreChip } from '@/components/catalog';
import {
    PlaybackRow,
    ScoredWords,
    Stars,
    Waveform,
    originalClip,
    originalSeconds,
    takeClip,
    usePlayer,
    useRecorder,
    wordsToTune,
} from '@/components/practice';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { clock } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Lesson, Recording, Sentence, TopicTag } from '@/types';

interface Props {
    lesson: Lesson;
    topic: TopicTag;
    has_audio: boolean;
    sentences: Sentence[];
    attempt_id: number | null;
    recordings: Recording[];
}

const RATES = [1, 0.75, 0.5];
const MAX_SECONDS = 60;
/** A press shorter than this is a tap, which starts a take that the next tap ends. */
const TAP_MS = 400;

const SENTENCE = 'text-center font-display font-bold tracking-tight text-ink';
const KEY = 'rounded-[5px] border border-line px-[7px] py-[3px] text-xs font-semibold text-muted-foreground';
const QUIET = 'text-[14px] font-semibold text-muted-foreground hover:text-ink disabled:opacity-50';

function isSpace(event: KeyboardEvent): boolean {
    return event.code === 'Space' || event.key === ' ';
}

function sentenceSize(text: string): string {
    return text.length > 110
        ? 'text-[22px] leading-8 lg:text-[32px] lg:leading-[42px]'
        : 'text-[30px] leading-[38px] lg:text-[46px] lg:leading-[58px]';
}

/** The sentence with its focus words marked. */
function withFocus(text: string, words: string[]): ReactNode {
    if (words.length === 0) {
        return text;
    }

    const pattern = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');

    return text.split(new RegExp(`(${pattern})`, 'gi')).map((part, index) =>
        index % 2 === 1 ? (
            <mark key={index} className="rounded-[8px] bg-primary-soft box-decoration-clone px-1 text-inherit">
                {part}
            </mark>
        ) : (
            part
        ),
    );
}

function verdict(take: Recording): { headline: string; summary: string } {
    if (take.score === null) {
        return {
            headline: 'Take saved',
            summary: "We couldn't score this one right now. Listen back, then move on or try again.",
        };
    }

    const tune = wordsToTune(take.word_scores);
    const headline =
        take.score >= 90
            ? 'Perfect echo!'
            : take.score >= 75
              ? 'Nice echo!'
              : take.score >= 55
                ? 'Getting there'
                : 'Give it another go';
    const summary =
        take.word_scores.length === 0
            ? 'Listen back and compare the two.'
            : tune.length === 0
              ? 'Every word landed.'
              : tune.length === 1
                ? `One word to tune: "${tune[0]}".`
                : `${tune.length} words to tune, starting with "${tune[0]}".`;

    return { headline, summary };
}

function pace(mine: number, original: number | null, voice: string): string | null {
    if (!original) {
        return null;
    }

    const percent = Math.round((Math.abs(mine - original) / original) * 100);
    if (percent < 5) {
        return `Your pace matched ${voice} almost exactly.`;
    }

    return `You were ${percent}% ${mine < original ? 'faster' : 'slower'} than ${voice}.`;
}

function PracticeRoom({ lesson, topic, has_audio, sentences, attempt_id, recordings }: Props) {
    const [takes, setTakes] = useState(() => new Map(recordings.map((take) => [take.sentence_id, take])));
    const [attemptId, setAttemptId] = useState(attempt_id);
    const [index, setIndex] = useState(() => {
        const next = sentences.findIndex((sentence) => !recordings.some((take) => take.sentence_id === sentence.id));

        return next === -1 ? sentences.length - 1 : next;
    });
    const [retrying, setRetrying] = useState(false);
    const [scoring, setScoring] = useState(false);
    const [elapsed, setElapsed] = useState(0);
    const [rate, setRate] = useState(1);
    const [showMeaning, setShowMeaning] = useState(false);
    const [listOpen, setListOpen] = useState(false);
    const [confirmingRestart, setConfirmingRestart] = useState(false);
    const pressedAt = useRef<number | null>(null);

    const player = usePlayer();
    const recorder = useRecorder();
    const upload = useHttp<{ audio: File | null; sentence_id: number; duration_ms: number }, Recording>({
        audio: null,
        sentence_id: 0,
        duration_ms: 0,
    });

    const sentence = sentences[index];
    const take = takes.get(sentence.id);
    const isLast = index === sentences.length - 1;
    const voice = sentence.speaker_name ?? (has_audio ? 'Original' : 'Voice');
    const level = lesson.difficulty.toUpperCase();
    const view = scoring ? 'scoring' : recorder.recording ? 'recording' : take && !retrying ? 'feedback' : 'ready';
    const busy = view === 'scoring' || view === 'recording';

    const { play } = player;
    useEffect(() => {
        play('original', originalClip(sentence, has_audio, rate), true);
    }, [play, sentence, has_audio, rate]);

    function toggle(key: string, clip: Parameters<typeof play>[1]) {
        if (player.playing === key) {
            player.stop();
        } else {
            play(key, clip);
        }
    }

    function goTo(next: number) {
        setIndex(next);
        setRetrying(false);
    }

    function finishLesson() {
        if (attemptId === null) {
            toast('Echo at least one sentence before finishing the lesson.');
            return;
        }

        router.put(
            `/attempts/${attemptId}`,
            {},
            { onError: (errors) => toast.error(Object.values(errors)[0] ?? "The lesson couldn't be finished.") },
        );
    }

    function next() {
        if (isLast) {
            finishLesson();
        } else {
            goTo(index + 1);
        }
    }

    async function endTake() {
        const recorded = await recorder.stop();
        if (!recorded) {
            return;
        }
        if (recorded.durationMs < TAP_MS) {
            toast('Hold the mic while you say the sentence.');
            return;
        }

        setScoring(true);
        try {
            upload.transform(() => ({
                audio: recorded.audio,
                sentence_id: sentence.id,
                duration_ms: recorded.durationMs,
            }));
            const saved = await upload.post(`/lessons/${lesson.id}/recordings`, {
                onError: (errors) => toast.error(Object.values(errors)[0] ?? "That take couldn't be saved."),
            });
            if (saved) {
                setTakes((current) => new Map(current).set(saved.sentence_id, saved));
                setAttemptId(saved.attempt_id);
                setRetrying(false);
            }
        } catch {
            toast.error("That take couldn't be saved. Check your connection and try again.");
        } finally {
            setScoring(false);
        }
    }

    function press() {
        if (scoring) {
            return;
        }
        if (recorder.recording) {
            void endTake();
            return;
        }

        pressedAt.current = performance.now();
        player.stop();
        setElapsed(0);
        void recorder.start();
    }

    function release() {
        const began = pressedAt.current;
        pressedAt.current = null;

        if (began !== null && performance.now() - began > TAP_MS) {
            void endTake();
        }
    }

    useEffect(() => {
        if (!recorder.recording) {
            return;
        }

        const began = Date.now();
        const timer = setInterval(() => {
            const seconds = Math.floor((Date.now() - began) / 1000);
            setElapsed(seconds);
            if (seconds >= MAX_SECONDS) {
                void endTake();
            }
        }, 250);

        return () => clearInterval(timer);
        // The timer belongs to one take: `endTake` from the render that started it sends the right sentence.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [recorder.recording]);

    // Re-subscribed on every render so the handlers always see the current sentence and view.
    useEffect(() => {
        function down(event: KeyboardEvent) {
            const target = event.target instanceof HTMLElement ? event.target : null;
            if (
                listOpen ||
                confirmingRestart ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                target?.closest('input, textarea, select')
            ) {
                return;
            }

            if (isSpace(event)) {
                event.preventDefault();
                if (!event.repeat) {
                    press();
                }
            } else if (event.repeat || busy) {
                return;
            } else if (event.key === 'Enter' && !target?.closest('button, a')) {
                play('original', originalClip(sentence, has_audio, rate));
            } else if (view === 'feedback' && event.code === 'KeyR') {
                setRetrying(true);
            } else if (view === 'feedback' && event.key === 'ArrowRight') {
                next();
            }
        }

        function up(event: KeyboardEvent) {
            if (isSpace(event) && !listOpen && !confirmingRestart) {
                event.preventDefault();
                release();
            }
        }

        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);

        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
        };
    });

    const feedback = view === 'feedback' && take ? verdict(take) : null;

    return (
        <div className="flex min-h-svh flex-col bg-white">
            <header className="shrink-0 px-5 pt-4 lg:px-10 lg:pt-6">
                <div className="flex items-center gap-3 lg:gap-6">
                    <div className="flex shrink-0 items-center gap-4 lg:w-[360px]">
                        <Link
                            href={`/topics/${topic.id}`}
                            aria-label="Leave the lesson"
                            className="flex size-10 items-center justify-center rounded-full border border-line text-ink hover:border-ink"
                        >
                            <X className="size-3.5" strokeWidth={2.5} />
                        </Link>
                        <div className="hidden min-w-0 flex-col gap-px lg:flex">
                            <span className="truncate text-base leading-[18px] font-semibold text-ink">
                                {lesson.title}
                            </span>
                            <span className="text-sm leading-4 text-muted-foreground">
                                {topic.name} · {level}
                            </span>
                        </div>
                    </div>
                    <div className="flex min-w-0 grow items-center justify-center gap-1 lg:gap-1.5" aria-hidden="true">
                        {sentences.map((each, position) => (
                            <span
                                key={each.id}
                                className={cn(
                                    'h-1.5 max-w-7 min-w-0.5 grow rounded-full',
                                    position === index ? 'bg-ink' : takes.has(each.id) ? 'bg-primary' : 'bg-line',
                                )}
                            />
                        ))}
                    </div>
                    <div className="flex shrink-0 items-center justify-end gap-3 lg:w-[360px]">
                        <span className="font-display text-md font-black text-ink">
                            {index + 1} / {sentences.length}
                        </span>
                        <Button
                            variant="pill"
                            size="pill"
                            className="hidden lg:inline-flex"
                            aria-label="Playback speed"
                            onClick={() => setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])}
                        >
                            {rate.toFixed(rate === 0.75 ? 2 : 1)}×
                        </Button>
                        <button
                            type="button"
                            aria-label="All sentences"
                            onClick={() => setListOpen(true)}
                            className="hidden size-10 items-center justify-center rounded-full border border-line text-ink hover:border-ink lg:flex"
                        >
                            <TextAlignStart className="size-4" strokeWidth={2.5} />
                        </button>
                    </div>
                </div>
                <p className="truncate pt-2 text-center text-sm text-muted-foreground lg:hidden">
                    {lesson.title} · {topic.name} · {level}
                </p>
            </header>

            <main className="flex grow flex-col items-center justify-center gap-8 px-5 py-6 lg:gap-10 lg:px-[120px]">
                <div className="flex max-w-[900px] flex-col items-center gap-5">
                    {sentence.speaker_name && (
                        <span className="text-sm font-bold tracking-wide text-listen uppercase">
                            {sentence.speaker_name}
                        </span>
                    )}
                    {feedback && take ? (
                        <ScoredWords
                            text={sentence.english_text}
                            words={take.word_scores}
                            className={cn(
                                SENTENCE,
                                sentenceSize(sentence.english_text),
                                'justify-center decoration-4 underline-offset-8 lg:decoration-[5px] lg:underline-offset-[10px]',
                            )}
                        />
                    ) : (
                        <p className={cn(SENTENCE, sentenceSize(sentence.english_text))}>
                            {withFocus(sentence.english_text, sentence.featured_words)}
                        </p>
                    )}
                    {showMeaning && sentence.chinese_text && (
                        <p className="text-center text-md text-muted-foreground" lang="zh-CN">
                            {sentence.chinese_text}
                        </p>
                    )}
                    {!feedback && (
                        <div className="flex flex-wrap items-center justify-center gap-2">
                            {sentence.chinese_text && (
                                <Button
                                    variant="pill"
                                    size="pill"
                                    aria-pressed={showMeaning}
                                    onClick={() => setShowMeaning(!showMeaning)}
                                >
                                    {showMeaning ? 'Hide meaning' : 'Show meaning'}
                                </Button>
                            )}
                            <Button
                                variant="pill"
                                size="pill"
                                aria-pressed={rate < 1}
                                onClick={() => setRate(rate < 1 ? 1 : 0.75)}
                            >
                                Slow it down
                            </Button>
                            {sentence.featured_words.map((word) => (
                                <Button
                                    key={word}
                                    variant="pill"
                                    size="pill"
                                    onClick={() => play(`word:${word}`, { say: word, rate: 0.85 })}
                                >
                                    Focus: "{word}"
                                </Button>
                            ))}
                        </div>
                    )}
                </div>

                {feedback && take ? (
                    <>
                        <div className="flex w-full max-w-[920px] flex-col gap-4 lg:flex-row lg:gap-6">
                            <div className="flex shrink-0 flex-col justify-between gap-2 rounded-[20px] border border-line px-6 py-[22px] lg:w-60">
                                <div className="flex flex-col gap-3">
                                    {take.score !== null && <Stars score={take.score} />}
                                    <span className="font-display text-[24px] leading-7 font-black tracking-tight text-ink">
                                        {feedback.headline}
                                    </span>
                                </div>
                                <span className="text-sm text-muted-foreground">{feedback.summary}</span>
                            </div>
                            <div className="flex min-w-0 grow flex-col justify-center gap-3 rounded-[20px] bg-surface px-[22px] py-5">
                                <PlaybackRow
                                    label={voice}
                                    tone="listen"
                                    playing={player.playing === 'original'}
                                    progress={player.progress}
                                    seconds={originalSeconds(sentence, has_audio)}
                                    onToggle={() => toggle('original', originalClip(sentence, has_audio, rate))}
                                />
                                <PlaybackRow
                                    label="You"
                                    tone="ink"
                                    playing={player.playing === 'take'}
                                    progress={player.progress}
                                    seconds={take.duration_ms / 1000}
                                    onToggle={() => toggle('take', takeClip(take))}
                                />
                                {pace(take.duration_ms / 1000, originalSeconds(sentence, has_audio), voice) && (
                                    <p className="flex items-center gap-2 pt-1 text-sm text-muted-foreground">
                                        <span className="size-2 shrink-0 rounded-full border-[1.5px] border-ink bg-primary" />
                                        {pace(take.duration_ms / 1000, originalSeconds(sentence, has_audio), voice)}
                                    </p>
                                )}
                            </div>
                        </div>
                        <div className="flex w-full items-center justify-center gap-3.5">
                            <Button
                                variant="outline-ink"
                                size="xl"
                                className="flex-1 px-3 sm:flex-none sm:px-6"
                                onClick={() => setRetrying(true)}
                            >
                                <RotateCw strokeWidth={2.5} />
                                Echo it again
                            </Button>
                            <Button
                                variant="hard"
                                size="xl"
                                className="flex-1 px-3 sm:flex-none sm:px-7"
                                onClick={next}
                            >
                                {isLast ? 'Finish lesson' : 'Next sentence'}
                                <ArrowRight strokeWidth={2.5} />
                            </Button>
                        </div>
                    </>
                ) : (
                    <>
                        <div className="flex w-full max-w-[574px] items-center gap-4 rounded-full bg-listen-soft py-3.5 pr-5 pl-3.5 text-listen">
                            <button
                                type="button"
                                onClick={() => toggle('original', originalClip(sentence, has_audio, rate))}
                                aria-label={player.playing === 'original' ? 'Stop' : 'Hear the sentence'}
                                className="flex size-12 shrink-0 items-center justify-center rounded-full bg-listen text-white"
                            >
                                {player.playing === 'original' ? (
                                    <Pause className="size-4 fill-current" />
                                ) : (
                                    <Play className="size-4 fill-current" />
                                )}
                            </button>
                            <Waveform
                                progress={player.playing === 'original' && player.progress > 0 ? player.progress : null}
                                className={cn(player.playing === 'original' && 'animate-pulse')}
                            />
                            <span className="max-w-24 shrink-0 truncate text-sm font-semibold">{voice}</span>
                        </div>

                        <div className="flex flex-col items-center gap-3.5">
                            <div className="relative flex size-[132px] items-center justify-center lg:size-[184px]">
                                <span
                                    className={cn(
                                        'absolute inset-0 rounded-full bg-primary/10',
                                        view === 'recording' && 'animate-pulse',
                                    )}
                                />
                                <span
                                    className={cn(
                                        'absolute inset-4 rounded-full bg-primary/15 lg:inset-[22px]',
                                        view === 'recording' && 'animate-pulse',
                                    )}
                                />
                                <button
                                    type="button"
                                    disabled={view === 'scoring'}
                                    aria-label={view === 'recording' ? 'Stop recording' : 'Record your echo'}
                                    aria-pressed={view === 'recording'}
                                    onPointerDown={press}
                                    onPointerUp={release}
                                    onPointerCancel={release}
                                    onPointerLeave={release}
                                    onContextMenu={(event) => event.preventDefault()}
                                    className="relative flex size-20 touch-none items-center justify-center rounded-full bg-primary text-white shadow-hard select-none active:translate-0.5 active:shadow-hard-sm disabled:opacity-70 lg:size-[104px]"
                                >
                                    {view === 'scoring' ? (
                                        <LoaderCircle className="size-8 animate-spin lg:size-10" />
                                    ) : (
                                        <Mic className="size-8 lg:size-10" strokeWidth={2} />
                                    )}
                                </button>
                            </div>
                            <p
                                className={cn(
                                    'flex items-center gap-2 text-base leading-[18px] font-semibold',
                                    view === 'ready' ? 'text-muted-foreground' : 'text-primary-strong',
                                )}
                                aria-live="polite"
                            >
                                {view === 'recording' && <span className="size-2 rounded-full bg-primary" />}
                                {view === 'recording'
                                    ? `Listening to you · ${clock(elapsed)}`
                                    : view === 'scoring'
                                      ? 'Scoring your echo…'
                                      : 'Hold to echo, or tap to start and stop'}
                            </p>
                        </div>
                    </>
                )}
            </main>

            <footer className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-4 px-5 pb-6 lg:h-20 lg:px-10 lg:py-6">
                <button
                    type="button"
                    disabled={busy}
                    onClick={next}
                    className={cn(QUIET, 'justify-self-start', feedback && 'invisible')}
                >
                    {isLast ? (
                        'Finish lesson'
                    ) : (
                        <>
                            Skip<span className="hidden lg:inline"> this one</span>
                        </>
                    )}
                </button>
                <div className="hidden items-center gap-2 text-sm text-muted-foreground lg:flex">
                    <kbd className={KEY}>space</kbd>
                    hold to record
                    <span className="w-4" />
                    <kbd className={KEY}>↵</kbd>
                    hear it again
                    {feedback && (
                        <>
                            <span className="w-4" />
                            <kbd className={KEY}>→</kbd>
                            {isLast ? 'finish' : 'next sentence'}
                        </>
                    )}
                </div>
                <span className="lg:hidden" />
                <button
                    type="button"
                    onClick={() => setListOpen(true)}
                    className={cn(QUIET, 'justify-self-end lg:hidden')}
                >
                    List
                </button>
                <button
                    type="button"
                    disabled={busy || takes.size === 0}
                    onClick={() => setConfirmingRestart(true)}
                    className={cn(QUIET, 'hidden justify-self-end lg:block', takes.size === 0 && 'invisible')}
                >
                    Start over
                </button>
            </footer>

            <Dialog open={listOpen} onOpenChange={setListOpen}>
                <DialogContent className="flex max-h-[85dvh] flex-col gap-4 sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle className="font-display text-[20px] font-black text-ink">
                            {lesson.title}
                        </DialogTitle>
                        <DialogDescription>
                            {takes.size} of {sentences.length} sentences echoed. Pick one to jump to it.
                        </DialogDescription>
                    </DialogHeader>
                    <ol className="-mx-2 flex min-h-0 flex-col overflow-y-auto">
                        {sentences.map((each, position) => {
                            const score = takes.get(each.id)?.score;

                            return (
                                <li key={each.id}>
                                    <button
                                        type="button"
                                        disabled={busy}
                                        aria-current={position === index ? 'step' : undefined}
                                        onClick={() => {
                                            goTo(position);
                                            setListOpen(false);
                                        }}
                                        className={cn(
                                            'flex w-full items-start gap-3 rounded-[12px] px-2 py-2.5 text-left hover:bg-surface',
                                            position === index && 'bg-surface',
                                        )}
                                    >
                                        <span className="w-6 shrink-0 pt-0.5 font-display text-base font-black text-ink">
                                            {position + 1}
                                        </span>
                                        <span className="flex min-w-0 grow flex-col gap-0.5">
                                            <span className="text-base font-semibold text-ink">
                                                {each.speaker_name && (
                                                    <span className="text-listen">{each.speaker_name}: </span>
                                                )}
                                                {each.english_text}
                                            </span>
                                            {each.chinese_text && (
                                                <span className="text-sm text-muted-foreground" lang="zh-CN">
                                                    {each.chinese_text}
                                                </span>
                                            )}
                                        </span>
                                        {typeof score === 'number' ? (
                                            <ScoreChip score={score} />
                                        ) : (
                                            takes.has(each.id) && (
                                                <span className="text-xs font-semibold text-muted-foreground">
                                                    Saved
                                                </span>
                                            )
                                        )}
                                    </button>
                                </li>
                            );
                        })}
                    </ol>
                    {takes.size > 0 && (
                        <Button
                            variant="ghost"
                            className="self-start text-muted-foreground lg:hidden"
                            onClick={() => {
                                setListOpen(false);
                                setConfirmingRestart(true);
                            }}
                        >
                            <RotateCw />
                            Start the lesson over
                        </Button>
                    )}
                </DialogContent>
            </Dialog>

            <AlertDialog open={confirmingRestart} onOpenChange={setConfirmingRestart}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Start this lesson over?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Your {takes.size === 1 ? 'take' : `${takes.size} takes`} on this lesson will be deleted.
                            Lessons you already finished keep their scores.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep going</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => {
                                if (attemptId !== null) {
                                    // A fresh component drops the takes this one still remembers.
                                    router.delete(`/attempts/${attemptId}`, { preserveState: false });
                                }
                            }}
                        >
                            Start over
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

export default function LessonShow(props: Props) {
    if (props.sentences.length === 0) {
        return (
            <div className="flex min-h-svh flex-col items-center justify-center gap-4 px-6 text-center">
                <h1 className="font-display text-[28px] font-black tracking-tight text-ink">{props.lesson.title}</h1>
                <p className="text-md text-muted-foreground">This lesson has no sentences yet.</p>
                <Button asChild variant="outline-ink" size="xl">
                    <Link href="/lessons">Back to lessons</Link>
                </Button>
            </div>
        );
    }

    return <PracticeRoom {...props} />;
}
