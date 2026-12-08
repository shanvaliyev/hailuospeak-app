import { usePage } from '@inertiajs/react';
import { type ReactNode, useState } from 'react';

import { IconTile, LessonRow, ProgressBar } from '@/components/catalog';
import { LevelFilter, Segmented } from '@/components/segmented';
import { DIFFICULTIES } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Difficulty, LessonCard, Tint } from '@/types';

/** How much of a set of lessons the learner has finished, and how well. */
export function lessonStats(lessons: LessonCard[]) {
    const scores = lessons.flatMap((lesson) =>
        lesson.progress.status === 'done' && lesson.progress.score !== null ? [lesson.progress.score] : [],
    );

    return {
        done: lessons.filter((lesson) => lesson.progress.status === 'done').length,
        total: lessons.length,
        averageScore: scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null,
    };
}

/** The tinted banner that opens a topic or collection page. */
export function CatalogHero({
    tint,
    icon,
    eyebrow,
    title,
    description,
    chips,
    stats,
    stacked = false,
}: {
    tint: Tint;
    icon: string;
    eyebrow: string;
    title: string;
    description: string | null;
    chips: (string | null)[];
    stats: { done: number; total: number; averageScore: number | null } | null;
    stacked?: boolean;
}) {
    return (
        <header className={cn(`tint-${tint} relative`, stacked && 'pt-4')}>
            {stacked && (
                <>
                    <span className="absolute inset-x-14 top-0 h-10 rounded-[20px] bg-(--tint-deep)" />
                    <span className="absolute inset-x-7 top-2 h-10 rounded-[22px] bg-(--tint-mid)" />
                </>
            )}
            <div className="relative flex flex-col gap-8 rounded-[24px] bg-(--tint) p-6 sm:p-10 md:flex-row md:items-end md:justify-between">
                <div className="flex flex-col gap-4">
                    <IconTile icon={icon} tint={tint} plain className="size-[58px] -rotate-3 rounded-[16px]" />
                    <div className="flex flex-col gap-2 pt-2">
                        <span className="text-sm font-bold tracking-wide text-(--tint-text) uppercase">{eyebrow}</span>
                        <h1 className="font-display text-[34px] leading-10 font-black tracking-tight text-ink sm:text-[44px] sm:leading-[48px]">
                            {title}
                        </h1>
                    </div>
                    {description && (
                        <p className="max-w-[600px] text-md text-(--tint-text) sm:leading-[26px]">{description}</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                        {chips
                            .filter((chip) => chip !== null)
                            .map((chip) => (
                                <span
                                    key={chip}
                                    className="rounded-full bg-white px-3 py-1.5 text-sm leading-4 font-bold text-ink"
                                >
                                    {chip}
                                </span>
                            ))}
                    </div>
                </div>
                {stats && (
                    <div className="flex w-full shrink-0 flex-col gap-3 md:w-60">
                        <div className="flex items-baseline gap-2">
                            <span className="font-display text-[48px] leading-[48px] font-black tracking-[-0.03em] text-ink">
                                {stats.done}
                            </span>
                            <span className="text-md font-bold text-ink">of {stats.total} done</span>
                        </div>
                        <ProgressBar
                            value={stats.done}
                            max={stats.total}
                            className="h-2 bg-(--tint-ink)/16"
                            barClassName="bg-(--tint-ink)"
                        />
                        <span className="text-sm text-(--tint-text)">
                            {stats.averageScore === null
                                ? 'Finish a lesson to see your score'
                                : `Average score ${stats.averageScore} so far`}
                        </span>
                    </div>
                )}
            </div>
        </header>
    );
}

type Show = 'all' | 'todo' | 'done';

/** A filterable list of lesson rows. Filtering happens in the browser: the lists are short. */
export function LessonList({ lessons, empty }: { lessons: LessonCard[]; empty: ReactNode }) {
    const { user } = usePage().props.auth;
    const [show, setShow] = useState<Show>('all');
    const [levels, setLevels] = useState<Difficulty[]>([]);

    const done = lessons.filter((lesson) => lesson.progress.status === 'done');
    const available = DIFFICULTIES.filter((level) => lessons.some((lesson) => lesson.difficulty === level));
    const visible = lessons.filter(
        (lesson) =>
            (show === 'all' || (show === 'done') === (lesson.progress.status === 'done')) &&
            (levels.length === 0 || levels.includes(lesson.difficulty)),
    );

    if (lessons.length === 0) {
        return <p className="py-10 text-center text-muted-foreground">{empty}</p>;
    }

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                {user ? (
                    <Segmented
                        label="Show"
                        value={show}
                        onChange={setShow}
                        options={[
                            { value: 'all', label: `All ${lessons.length}` },
                            { value: 'todo', label: `To do ${lessons.length - done.length}` },
                            { value: 'done', label: `Done ${done.length}` },
                        ]}
                    />
                ) : (
                    <span />
                )}
                {available.length > 1 && <LevelFilter value={levels} onChange={setLevels} available={available} />}
            </div>
            <div className="border-t border-line">
                {visible.map((lesson) => (
                    <LessonRow key={lesson.id} lesson={lesson} />
                ))}
                {visible.length === 0 && (
                    <p className="py-10 text-center text-muted-foreground">Nothing here with those filters.</p>
                )}
            </div>
        </div>
    );
}
