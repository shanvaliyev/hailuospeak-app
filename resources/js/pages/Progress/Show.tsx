import { Link, router } from '@inertiajs/react';
import { Check, Lock, Play, Star } from 'lucide-react';
import type { ReactNode } from 'react';

import { Conch } from '@/components/brand';
import { LevelBadge, ScoreChip, SectionHeading } from '@/components/catalog';
import { Segmented } from '@/components/segmented';
import { Button } from '@/components/ui/button';
import { clock, daysAgo, formatDate, spokenTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Difficulty } from '@/types';

type Range = 'week' | 'month' | 'all';

interface HeatDay {
    date: string;
    sentences: number;
    is_today: boolean;
    is_future: boolean;
}

interface WeekScore {
    week: string;
    score: number;
}

interface Sticker {
    key: string;
    name: string;
    earned: boolean;
}

interface HistoryEntry {
    id: number;
    lesson_id: number;
    title: string;
    difficulty: Difficulty;
    sentence_count: number;
    started_at: string;
    completed_at: string | null;
    recorded: number;
    score: number | null;
    seconds: number;
}

interface Props {
    range: Range;
    totals: { sentences: number; seconds: number; active_days: number; score: number | null };
    score_change: number | null;
    sentences_all_time: number;
    member_since: string;
    streak: number;
    best_streak: number;
    daily_goal: number;
    heatmap: HeatDay[];
    weekly_scores: WeekScore[];
    stickers: Sticker[];
    history: HistoryEntry[];
}

const RANGES: { value: Range; label: string }[] = [
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' },
    { value: 'all', label: 'All time' },
];

const HEAT = ['bg-surface', 'bg-primary/20', 'bg-primary/40', 'bg-primary/70', 'bg-primary', 'bg-ink'];

function heat(sentences: number, goal: number): string {
    if (sentences === 0) {
        return HEAT[0];
    }

    return sentences >= goal ? HEAT[5] : HEAT[1 + Math.min(3, Math.floor((sentences / goal) * 4))];
}

const STICKERS: Record<string, { className: string; art: ReactNode }> = {
    first_echo: { className: 'bg-ink text-primary shadow-hard-primary', art: <Conch className="size-9" /> },
    week: { className: 'bg-primary text-white shadow-hard', art: '7' },
    hundred: { className: 'bg-good text-white shadow-hard', art: '100' },
    thousand: { className: 'bg-listen text-white shadow-hard', art: '1k' },
    lesson: { className: 'bg-ink text-white shadow-hard-primary', art: <Check className="size-8" strokeWidth={3} /> },
    perfect: { className: 'bg-primary text-white shadow-hard', art: <Star className="size-8 fill-current" /> },
};

function Stat({ value, label, aside }: { value: string; label: string; aside?: ReactNode }) {
    return (
        <div className="flex flex-col gap-1 py-5 lg:px-6 lg:py-6 lg:first:pl-0">
            <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-display text-[32px] leading-10 font-black tracking-tight text-ink lg:text-[40px] lg:leading-[44px]">
                    {value}
                </span>
                {aside}
            </div>
            <span className="text-base text-muted-foreground">{label}</span>
        </div>
    );
}

function ScoreChart({ weeks }: { weeks: WeekScore[] }) {
    if (weeks.length < 2) {
        return (
            <p className="rounded-[16px] bg-surface px-5 py-8 text-center text-sm text-muted-foreground">
                {weeks.length === 1
                    ? `This week you average ${weeks[0].score}. Echo again next week to see a trend.`
                    : 'Echo a sentence to start your score chart.'}
            </p>
        );
    }

    const width = 420;
    const height = 150;
    const floor = Math.max(0, Math.min(...weeks.map((week) => week.score)) - 15);
    const points = weeks.map((week, index) => ({
        x: 6 + (index / (weeks.length - 1)) * (width - 12),
        y: height - ((week.score - floor) / (100 - floor)) * (height - 12),
    }));
    const line = points.map((point) => `${point.x},${point.y}`).join(' L');
    const last = points[points.length - 1];

    return (
        <div className="flex flex-col gap-3">
            <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="Weekly average score">
                <path d={`M${points[0].x},${height} L${line} L${last.x},${height} Z`} className="fill-primary-soft" />
                <path d={`M${line}`} fill="none" className="stroke-ink" strokeWidth="2.5" strokeLinejoin="round" />
                <circle cx={last.x} cy={last.y} r="5" className="fill-primary stroke-ink" strokeWidth="2.5" />
            </svg>
            <div className="flex justify-between text-xs font-bold tracking-wide uppercase">
                <span className="text-muted-foreground">{weeks[0].week}</span>
                <span className="text-ink">
                    {weeks[weeks.length - 1].week} · {weeks[weeks.length - 1].score}
                </span>
            </div>
        </div>
    );
}

function historyDay(timestamp: string): string {
    const days = daysAgo(timestamp);
    if (days <= 0) {
        return 'Today';
    }

    return days === 1 ? 'Yesterday' : formatDate(timestamp, { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function ProgressShow({
    range,
    totals,
    score_change,
    sentences_all_time,
    member_since,
    streak,
    best_streak,
    daily_goal,
    heatmap,
    weekly_scores,
    stickers,
    history,
}: Props) {
    const past = heatmap.filter((day) => !day.is_future);
    const activeDays = past.filter((day) => day.sentences > 0).length;

    return (
        <div className="flex flex-col gap-10">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex flex-col gap-2">
                    <h1 className="font-display text-[36px] leading-10 font-black tracking-tight text-ink sm:text-[48px] sm:leading-[52px]">
                        Your echo so far
                    </h1>
                    <p className="text-md text-muted-foreground">
                        Member since {formatDate(member_since, { month: 'long', year: 'numeric' })}.{' '}
                        {sentences_all_time.toLocaleString('en')} sentences spoken out loud.
                    </p>
                </div>
                <Segmented
                    label="Period"
                    value={range}
                    options={RANGES}
                    onChange={(next) =>
                        router.get('/progress', next === 'all' ? {} : { range: next }, {
                            preserveState: true,
                            preserveScroll: true,
                            replace: true,
                        })
                    }
                    className="self-start sm:self-auto"
                />
            </header>

            <section className="grid grid-cols-2 gap-x-6 divide-line border-y border-line lg:grid-cols-4 lg:gap-x-0 lg:divide-x">
                <Stat value={totals.sentences.toLocaleString('en')} label="sentences echoed" />
                <Stat value={spokenTime(totals.seconds)} label="spoken out loud" />
                <Stat
                    value={totals.score === null ? '–' : String(totals.score)}
                    label="average echo score"
                    aside={
                        score_change !== null &&
                        score_change !== 0 && (
                            <span className={cn('text-sm font-bold', score_change > 0 ? 'text-good' : 'text-bad')}>
                                {score_change > 0 ? '▲' : '▼'} {Math.abs(score_change)} this month
                            </span>
                        )
                    }
                />
                <Stat
                    value={String(streak)}
                    label="day streak"
                    aside={<span className="text-base text-muted-foreground">/ best {best_streak}</span>}
                />
            </section>

            <div className="grid gap-10 lg:grid-cols-[3fr_2fr]">
                <section className="flex flex-col gap-4">
                    <SectionHeading
                        title="Days you showed up"
                        action={
                            <span className="text-sm text-muted-foreground">
                                Last {heatmap.length / 7} weeks · {activeDays} of {past.length} days
                            </span>
                        }
                    />
                    <div className="flex max-w-[520px] gap-3">
                        <div className="grid shrink-0 grid-rows-7 gap-1 text-xs font-semibold text-muted-foreground">
                            {['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((label, index) => (
                                <span key={index} className="flex items-center">
                                    {label}
                                </span>
                            ))}
                        </div>
                        <div className="grid grow auto-cols-fr grid-flow-col grid-rows-7 gap-1">
                            {heatmap.map((day) => (
                                <span
                                    key={day.date}
                                    title={day.is_future ? undefined : `${day.date}: ${day.sentences} sentences`}
                                    className={cn(
                                        'aspect-square rounded-[4px]',
                                        day.is_future ? 'invisible' : heat(day.sentences, daily_goal),
                                        day.is_today && 'outline-2 outline-ink',
                                    )}
                                />
                            ))}
                        </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        Less
                        <span className="flex gap-1">
                            {HEAT.map((shade) => (
                                <span key={shade} className={cn('size-3.5 rounded-[3px]', shade)} />
                            ))}
                        </span>
                        More · black = goal hit ({daily_goal} sentences)
                    </div>
                </section>

                <section className="flex flex-col gap-4">
                    <SectionHeading
                        title="Echo score"
                        action={<span className="text-sm text-muted-foreground">Weekly average</span>}
                    />
                    <ScoreChart weeks={weekly_scores} />
                </section>
            </div>

            <section className="flex flex-col gap-5">
                <SectionHeading
                    title="Stickers"
                    note={`${stickers.filter((sticker) => sticker.earned).length} of ${stickers.length}`}
                />
                <div className="-mx-5 flex gap-4 overflow-x-auto px-5 pb-2 lg:mx-0 lg:flex-wrap lg:px-0">
                    {stickers.map((sticker, index) => (
                        <div key={sticker.key} className="flex w-[92px] shrink-0 flex-col items-center gap-3">
                            {sticker.earned ? (
                                <span
                                    className={cn(
                                        'flex size-[76px] items-center justify-center rounded-[20px] border-2 border-ink font-display text-[26px] font-black',
                                        index % 2 === 0 ? '-rotate-6' : 'rotate-3',
                                        STICKERS[sticker.key]?.className,
                                    )}
                                >
                                    {STICKERS[sticker.key]?.art}
                                </span>
                            ) : (
                                <span className="flex size-[76px] items-center justify-center rounded-[20px] border-2 border-dashed border-[#c8c8c8] text-[#9a9a9a]">
                                    <Lock className="size-5" />
                                </span>
                            )}
                            <span
                                className={cn(
                                    'text-center text-sm font-bold',
                                    sticker.earned ? 'text-ink' : 'text-muted-foreground',
                                )}
                            >
                                {sticker.name}
                            </span>
                        </div>
                    ))}
                </div>
            </section>

            <section className="flex flex-col gap-4">
                <SectionHeading title="History" />
                {history.length === 0 ? (
                    <div className="flex flex-col items-center gap-4 rounded-[18px] border border-dashed border-[#c8c8c8] px-6 py-12 text-center">
                        <p className="text-md text-muted-foreground">Nothing here yet. Your first echo starts it.</p>
                        <Button asChild variant="outline-ink" size="lg">
                            <Link href="/lessons">Pick a lesson</Link>
                        </Button>
                    </div>
                ) : (
                    <div className="border-t border-line">
                        {history.map((entry) => (
                            <Link
                                key={entry.id}
                                href={entry.completed_at ? `/attempts/${entry.id}` : `/lessons/${entry.lesson_id}`}
                                className="group flex items-center gap-4 border-b border-line py-4"
                            >
                                <span className="flex w-[92px] shrink-0 flex-col sm:w-[110px]">
                                    <span className="text-base font-bold text-ink">{historyDay(entry.started_at)}</span>
                                    <span className="text-sm text-muted-foreground">
                                        {formatDate(entry.started_at, {
                                            hour: '2-digit',
                                            minute: '2-digit',
                                            hourCycle: 'h23',
                                        })}
                                    </span>
                                </span>
                                <span className="flex min-w-0 grow flex-col">
                                    <span className="truncate font-display text-md font-bold text-ink">
                                        {entry.title}
                                    </span>
                                    <span className="text-sm text-muted-foreground md:hidden">
                                        {entry.recorded} of {entry.sentence_count}
                                        {!entry.completed_at && ' · paused'}
                                    </span>
                                </span>
                                <LevelBadge className="hidden sm:block">{entry.difficulty}</LevelBadge>
                                <span className="hidden w-32 shrink-0 text-sm text-muted-foreground md:block">
                                    {entry.recorded} of {entry.sentence_count}
                                    {!entry.completed_at && ' · paused'}
                                </span>
                                <span className="hidden w-10 shrink-0 text-sm text-muted-foreground sm:block">
                                    {clock(entry.seconds)}
                                </span>
                                <span className="flex w-9 shrink-0 justify-end">
                                    {entry.score !== null && <ScoreChip score={entry.score} />}
                                </span>
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line text-ink group-hover:border-ink">
                                    <Play className="size-3 fill-current" />
                                </span>
                            </Link>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}
