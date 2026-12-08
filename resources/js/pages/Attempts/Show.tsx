import { Link } from '@inertiajs/react';
import { ArrowRight, Pause, Play, X } from 'lucide-react';
import { useRef } from 'react';

import { Conch } from '@/components/brand';
import { ScoreChip } from '@/components/catalog';
import { ScoredWords, originalClip, takeClip, usePlayer, wordsToTune } from '@/components/practice';
import { Button } from '@/components/ui/button';
import { plural, spokenTime } from '@/lib/format';
import type { Lesson, LessonCard, Recording, Sentence, TopicTag } from '@/types';

interface Props {
    attempt: { id: number; lesson_id: number; completed_at: string | null };
    lesson: Lesson;
    topic: TopicTag;
    has_audio: boolean;
    sentences: Sentence[];
    recordings: Recording[];
    score: number | null;
    seconds: number;
    streak: number;
    next_lesson: LessonCard | null;
}

/** The words that missed most often across the lesson, worst first. */
function trickiestWords(recordings: Recording[]): string[] {
    const misses = new Map<string, number>();
    for (const word of recordings.flatMap((take) => wordsToTune(take.word_scores))) {
        const key = word.toLowerCase();
        misses.set(key, (misses.get(key) ?? 0) + 1);
    }

    return [...misses.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([word]) => word);
}

function Stat({ value, label }: { value: string | number; label: string }) {
    return (
        <div className="flex grow basis-0 flex-col items-center gap-1 border-line py-5 not-last:border-r">
            <span className="font-display text-[30px] leading-10 font-black text-ink sm:text-[36px]">{value}</span>
            <span className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase sm:text-sm">
                {label}
            </span>
        </div>
    );
}

export default function AttemptShow({
    attempt,
    lesson,
    topic,
    has_audio,
    sentences,
    recordings,
    score,
    seconds,
    streak,
    next_lesson,
}: Props) {
    const player = usePlayer();
    const echoes = useRef<HTMLElement>(null);
    const done = attempt.completed_at !== null;
    const takes = new Map(recordings.map((take) => [take.sentence_id, take]));
    const tricky = trickiestWords(recordings);
    const scored = recordings.some((take) => take.score !== null);

    function toggle(key: string, clip: Parameters<typeof player.play>[1]) {
        if (player.playing === key) {
            player.stop();
        } else {
            player.play(key, clip);
        }
    }

    return (
        <div className="flex min-h-svh flex-col items-center gap-8 bg-primary px-4 py-6 sm:py-14">
            <Link
                href="/"
                aria-label="Back to home"
                className="flex size-10 items-center justify-center self-start rounded-full border-2 border-ink bg-white text-ink sm:fixed sm:top-6 sm:left-6"
            >
                <X className="size-3.5" strokeWidth={2.5} />
            </Link>

            <section className="flex w-full max-w-[640px] flex-col items-center gap-8 rounded-[32px] border-2 border-ink bg-white px-6 pt-10 pb-8 shadow-[8px_8px_0_var(--color-ink)] sm:gap-9 sm:px-14 sm:pt-14 sm:pb-12">
                <div className="relative flex h-[150px] w-[220px] items-center justify-center">
                    <span className="absolute top-[18px] left-6 h-1.5 w-3.5 -rotate-[30deg] rounded-[2px] bg-listen" />
                    <span className="absolute top-2 left-40 size-3 rounded-full border-[3px] border-primary" />
                    <span className="absolute top-[110px] left-3.5 size-2.5 rounded-full border-2 border-ink bg-primary" />
                    <span className="absolute top-[120px] left-[190px] h-1.5 w-4 rotate-[25deg] rounded-[2px] bg-ink" />
                    <span className="absolute top-[46px] left-[196px] size-2 rounded-full bg-listen" />
                    <span className="flex size-[120px] -rotate-[8deg] items-center justify-center rounded-[32px] border-[3px] border-ink bg-primary text-ink shadow-[5px_5px_0_var(--color-ink)]">
                        <Conch className="size-[84px]" />
                    </span>
                </div>

                <div className="flex flex-col items-center gap-2.5 text-center">
                    <h1 className="font-display text-[38px] leading-[44px] font-black tracking-[-0.03em] text-ink sm:text-[52px] sm:leading-[56px]">
                        {done ? 'Lesson complete!' : 'Your echoes so far'}
                    </h1>
                    <p className="text-[16px] leading-6 text-muted-foreground">
                        {lesson.title} · {plural(lesson.sentence_count, 'sentence')}
                        {seconds > 0 && ` · ${spokenTime(seconds)} out loud`}
                    </p>
                </div>

                <div className="flex w-full border-y border-line">
                    <Stat value={score ?? '–'} label="Avg score" />
                    <Stat value={recordings.length} label={recordings.length === 1 ? 'Sentence' : 'Sentences'} />
                    <Stat value={streak} label="Day streak" />
                </div>

                {scored && (
                    <div className="flex w-full items-center gap-3 rounded-[12px] bg-primary-soft px-[18px] py-3.5">
                        <span className="flex h-7 w-9 shrink-0 items-center justify-center rounded-[7px] border border-line bg-white font-display text-[14px] font-bold text-ink">
                            Aa
                        </span>
                        <p className="text-base text-ink">
                            {tricky.length > 0
                                ? `To tune next time: ${tricky.map((word) => `"${word}"`).join(', ')}.`
                                : 'Every word landed. The conch is impressed.'}
                        </p>
                    </div>
                )}

                <div className="flex w-full flex-col gap-3 sm:flex-row">
                    <Button
                        variant="outline-ink"
                        size="xl"
                        className="h-[54px] sm:flex-1"
                        onClick={() => echoes.current?.scrollIntoView({ behavior: 'smooth' })}
                    >
                        Replay my echoes
                    </Button>
                    <Button asChild variant="hard-ink" size="xl" className="h-[54px] sm:flex-1">
                        {!done ? (
                            <Link href={`/lessons/${lesson.id}`}>
                                Continue lesson
                                <ArrowRight strokeWidth={2.5} />
                            </Link>
                        ) : next_lesson ? (
                            <Link href={`/lessons/${next_lesson.id}`}>
                                Next lesson
                                <ArrowRight strokeWidth={2.5} />
                            </Link>
                        ) : (
                            <Link href={`/topics/${topic.id}`}>
                                More {topic.name} lessons
                                <ArrowRight strokeWidth={2.5} />
                            </Link>
                        )}
                    </Button>
                </div>
            </section>

            <section
                ref={echoes}
                className="flex w-full max-w-[640px] scroll-mt-6 flex-col rounded-[24px] border-2 border-ink bg-white px-6 py-6 sm:px-10 sm:py-8"
            >
                <h2 className="font-display text-[22px] leading-7 font-bold text-ink">Your echoes</h2>
                <ol className="flex flex-col">
                    {sentences.map((sentence) => {
                        const take = takes.get(sentence.id);
                        const original = `original:${sentence.id}`;
                        const mine = `take:${sentence.id}`;

                        return (
                            <li key={sentence.id} className="flex flex-col gap-2.5 border-line py-4 not-last:border-b">
                                <div className="flex items-start justify-between gap-3">
                                    <ScoredWords
                                        text={sentence.english_text}
                                        words={take?.word_scores ?? []}
                                        className="font-display text-[19px] leading-8 font-bold text-ink decoration-[3px] underline-offset-[6px]"
                                    />
                                    {take && take.score !== null && <ScoreChip score={take.score} className="mt-1" />}
                                </div>
                                {sentence.chinese_text && (
                                    <p className="text-sm text-muted-foreground" lang="zh-CN">
                                        {sentence.chinese_text}
                                    </p>
                                )}
                                <div className="flex flex-wrap items-center gap-2">
                                    <Button
                                        variant="pill"
                                        size="pill"
                                        className="text-listen"
                                        onClick={() => toggle(original, originalClip(sentence, has_audio))}
                                    >
                                        {player.playing === original ? (
                                            <Pause className="fill-current" />
                                        ) : (
                                            <Play className="fill-current" />
                                        )}
                                        {sentence.speaker_name ?? 'Original'}
                                    </Button>
                                    {take ? (
                                        <Button variant="pill" size="pill" onClick={() => toggle(mine, takeClip(take))}>
                                            {player.playing === mine ? (
                                                <Pause className="fill-current" />
                                            ) : (
                                                <Play className="fill-current" />
                                            )}
                                            You · {(take.duration_ms / 1000).toFixed(1)}s
                                        </Button>
                                    ) : (
                                        <span className="text-sm text-muted-foreground">Skipped</span>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ol>
            </section>
        </div>
    );
}
