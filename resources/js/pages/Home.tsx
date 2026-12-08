import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, Check, Play } from 'lucide-react';

import { Conch } from '@/components/brand';
import { CollectionCard, IconTile, LevelBadge, SectionHeading, quoted } from '@/components/catalog';
import { Button } from '@/components/ui/button';
import { formatDate, greeting, plural, relativeDay } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { CollectionTile, LessonCard, ResumeCard } from '@/types';

interface Activity {
    streak: number;
    week: { label: string; sentences: number; is_today: boolean }[];
    sentences_today: number;
    daily_goal: number;
}

interface Props {
    quick_start: LessonCard[];
    trending: LessonCard[];
    collections: CollectionTile[];
    resume: ResumeCard | null;
    activity: Activity | null;
}

const MORE = 'text-[14px] font-semibold text-muted-foreground hover:text-ink';

function ContinueCard({ resume }: { resume: ResumeCard }) {
    const percent = Math.round((resume.recorded / Math.max(resume.sentence_count, 1)) * 100);

    return (
        <section className="flex flex-col gap-5 rounded-[14px] bg-ink p-5 sm:gap-7 sm:px-9 sm:py-8">
            <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-semibold tracking-wide text-white/60 uppercase">
                        Continue where you left off
                    </span>
                    <h2 className="font-display text-[24px] leading-7 font-black tracking-tight text-white sm:text-[32px] sm:leading-9">
                        {resume.title}
                    </h2>
                    <span className="text-base leading-[18px] text-white/70">
                        {resume.topic.name} · {resume.difficulty.toUpperCase()} ·{' '}
                        {plural(resume.sentence_count, 'sentence')}
                    </span>
                </div>
                <span className="shrink-0 rotate-3 rounded-full bg-primary px-3.5 py-2 font-display text-base leading-[18px] font-black text-ink">
                    {resume.recorded} / {resume.sentence_count}
                </span>
            </div>
            {resume.next_sentence && (
                <div className="flex items-center gap-4 rounded-[16px] bg-white px-4 py-3.5 sm:px-[22px] sm:py-[18px]">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-white">
                        <Play className="size-4 fill-current" />
                    </span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-sm text-muted-foreground">Up next · sentence {resume.next_position}</span>
                        <span className="line-clamp-2 font-display text-[17px] leading-6 font-semibold text-ink sm:text-[19px] sm:leading-[26px]">
                            {quoted(resume.next_sentence)}
                        </span>
                    </span>
                </div>
            )}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="hidden items-center gap-3 sm:flex">
                    <span className="flex h-2 w-[220px] rounded-full bg-white/20">
                        <span className="rounded-full bg-primary" style={{ width: `${percent}%` }} />
                    </span>
                    <span className="text-sm font-semibold text-white">{percent}%</span>
                </div>
                <Button asChild variant="hard-white" size="xl">
                    <Link href={`/lessons/${resume.lesson_id}`}>
                        Continue lesson
                        <ArrowRight strokeWidth={2.5} />
                    </Link>
                </Button>
            </div>
        </section>
    );
}

function QuickStartCard({ lesson, className }: { lesson: LessonCard; className?: string }) {
    return (
        <Link
            href={`/lessons/${lesson.id}`}
            className={cn(
                'flex w-[168px] shrink-0 flex-col gap-[18px] rounded-[18px] border border-line p-5 transition-colors hover:border-ink sm:w-auto',
                className,
            )}
        >
            <span className="flex items-start justify-between">
                <IconTile icon={lesson.topic.icon} tint={lesson.topic.tint} />
                <LevelBadge>{lesson.difficulty}</LevelBadge>
            </span>
            <span className="flex grow flex-col gap-1">
                <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {lesson.topic.name}
                </span>
                <span className="min-h-[46px] font-display text-[18px] leading-[23px] font-bold text-ink">
                    {lesson.title}
                </span>
            </span>
            <span className="text-sm text-muted-foreground">
                Added {relativeDay(lesson.added_at)}
                {lesson.duration_minutes && ` · ${lesson.duration_minutes} min`}
            </span>
        </Link>
    );
}

function TrendingRow({ lesson, rank }: { lesson: LessonCard; rank: number }) {
    return (
        <Link href={`/lessons/${lesson.id}`} className="group flex items-center gap-4 border-b border-line py-3.5">
            <span className="w-9 shrink-0 font-display text-[32px] leading-8 font-black tracking-[-0.03em] text-ink">
                {rank}
            </span>
            <span className="flex min-w-0 grow flex-col gap-[3px]">
                <span className="text-base leading-5 font-semibold text-ink group-hover:underline">{lesson.title}</span>
                <span className="text-sm text-muted-foreground">
                    {lesson.topic.name} · {plural(lesson.sentence_count, 'sentence')}
                </span>
            </span>
            <LevelBadge>{lesson.difficulty}</LevelBadge>
        </Link>
    );
}

function StreakCard({ activity }: { activity: Activity }) {
    return (
        <section className="flex flex-col gap-[18px] rounded-[20px] border border-line p-6">
            <div className="flex items-end justify-between">
                <div className="flex flex-col gap-0.5">
                    <span className="font-display text-[56px] leading-[56px] font-black tracking-[-0.03em] text-ink">
                        {activity.streak}
                    </span>
                    <span className="text-base leading-[18px] font-semibold text-ink">day streak</span>
                </div>
                <span className="flex size-14 rotate-[8deg] items-center justify-center rounded-[16px] bg-primary text-ink shadow-hard-sm">
                    <Conch className="size-[34px]" />
                </span>
            </div>
            <div className="flex justify-between">
                {activity.week.map((day, index) => (
                    <div key={index} className="flex w-8 flex-col items-center gap-1.5">
                        {day.is_today ? (
                            <span
                                className={cn(
                                    'flex size-8 items-center justify-center rounded-full border-2 border-ink text-xs font-bold',
                                    day.sentences > 0 ? 'bg-primary text-white' : 'bg-white text-ink',
                                )}
                            >
                                {day.sentences}
                            </span>
                        ) : day.sentences > 0 ? (
                            <span className="flex size-8 items-center justify-center rounded-full bg-ink text-primary">
                                <Check className="size-3.5" strokeWidth={3} />
                            </span>
                        ) : (
                            <span className="size-8 rounded-full border-[1.5px] border-dashed border-[#c8c8c8]" />
                        )}
                        <span
                            className={cn(
                                'text-xs',
                                day.is_today ? 'font-bold text-ink' : 'font-semibold text-muted-foreground',
                            )}
                        >
                            {day.label}
                        </span>
                    </div>
                ))}
            </div>
        </section>
    );
}

function GoalCard({ activity, className }: { activity: Activity; className?: string }) {
    const { sentences_today: done, daily_goal: goal } = activity;
    const circumference = 2 * Math.PI * 36;
    const remaining = goal - done;

    return (
        <section className={cn('flex items-center gap-5 rounded-[20px] border border-line p-5 sm:p-6', className)}>
            <div className="relative flex size-[84px] shrink-0 items-center justify-center">
                <svg viewBox="0 0 84 84" className="absolute inset-0 -rotate-90" aria-hidden="true">
                    <circle cx="42" cy="42" r="36" fill="none" stroke="#ededed" strokeWidth="8" />
                    <circle
                        cx="42"
                        cy="42"
                        r="36"
                        fill="none"
                        stroke="var(--primary)"
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={`${Math.min(done / goal, 1) * circumference} ${circumference}`}
                        className={cn(done === 0 && 'hidden')}
                    />
                </svg>
                <span className="font-display text-[22px] leading-7 font-black text-ink">{done}</span>
            </div>
            <div className="flex flex-col gap-1">
                <span className="text-base leading-[18px] font-semibold text-ink">Today's goal</span>
                <span className="text-[14px] leading-5 text-muted-foreground">
                    {remaining > 0
                        ? `${done} of ${goal} sentences shadowed. ${remaining} more and the conch sings.`
                        : `${plural(done, 'sentence')} shadowed today. The conch is singing.`}
                </span>
            </div>
        </section>
    );
}

export default function Home({ quick_start, trending, collections, resume, activity }: Props) {
    const { user } = usePage().props.auth;

    return (
        <div className="flex gap-12">
            <div className="flex min-w-0 grow flex-col gap-10">
                {user && activity ? (
                    <header className="flex items-start justify-between gap-4">
                        <div className="flex flex-col gap-2.5">
                            <span className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
                                {formatDate(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })}
                            </span>
                            <h1 className="font-display text-[32px] leading-9 font-black tracking-tight text-ink sm:text-[48px] sm:leading-[52px]">
                                {greeting()}
                                {user.name && `, ${user.name}`}.
                            </h1>
                            <p className="text-md text-muted-foreground sm:leading-[26px]">
                                {activity.streak > 1
                                    ? `${activity.streak} days of showing up. Your voice is getting louder.`
                                    : 'Ten minutes out loud today. Your voice will thank you.'}
                            </p>
                        </div>
                        <span className="flex shrink-0 items-center gap-2 rounded-full border-[1.5px] border-ink py-1.5 pr-3.5 pl-1.5 xl:hidden">
                            <span className="flex size-7 items-center justify-center rounded-[8px] bg-primary text-ink">
                                <Conch className="size-5" />
                            </span>
                            <span className="font-display text-base font-black text-ink">{activity.streak}</span>
                        </span>
                    </header>
                ) : (
                    <header className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                        <div className="flex flex-col gap-2.5">
                            <span className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
                                Ten minutes a day
                            </span>
                            <h1 className="font-display text-[36px] leading-10 font-black tracking-tight text-ink sm:text-[48px] sm:leading-[52px]">
                                Your voice, on repeat.
                            </h1>
                            <p className="text-md text-muted-foreground sm:leading-[26px]">
                                Hear a native sentence, echo it back, and find out exactly which sound to fix.
                            </p>
                        </div>
                        <div className="flex shrink-0 flex-col gap-3 md:items-end">
                            <Button asChild variant="hard-ink" size="xl">
                                <Link href="/login">
                                    Log in to start
                                    <ArrowRight strokeWidth={2.5} />
                                </Link>
                            </Button>
                            <span className="text-sm text-muted-foreground">Phone number only · no passwords</span>
                        </div>
                    </header>
                )}

                {resume && <ContinueCard resume={resume} />}
                {activity && <GoalCard activity={activity} className="xl:hidden" />}

                {quick_start.length > 0 && (
                    <section className="flex flex-col gap-4">
                        <SectionHeading
                            title="Quick start"
                            action={
                                <Link href="/lessons?sort=newest" className={MORE}>
                                    See all new
                                </Link>
                            }
                        />
                        <div
                            className={cn(
                                '-mx-5 flex gap-4 overflow-x-auto px-5 sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0',
                                user ? 'lg:grid-cols-4 xl:grid-cols-3' : 'lg:grid-cols-4',
                            )}
                        >
                            {quick_start.map((lesson, index) => (
                                <QuickStartCard
                                    key={lesson.id}
                                    lesson={lesson}
                                    className={cn(user && index === 3 && 'xl:hidden')}
                                />
                            ))}
                        </div>
                    </section>
                )}

                {trending.length > 0 && (
                    <section className="flex flex-col gap-3">
                        <SectionHeading title="Trending this week" note="Picked by the hailuospeak team" />
                        <div className="grid gap-x-8 md:grid-flow-col md:grid-cols-2 md:grid-rows-3">
                            {trending.map((lesson, index) => (
                                <TrendingRow key={lesson.id} lesson={lesson} rank={index + 1} />
                            ))}
                        </div>
                    </section>
                )}

                {collections.length > 0 && (
                    <section className="flex flex-col gap-4">
                        <SectionHeading
                            title="Collections"
                            action={
                                <Link href="/collections" className={MORE}>
                                    All collections
                                </Link>
                            }
                        />
                        <div className="-mx-5 flex gap-4 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-3 md:px-0">
                            {collections.map((collection) => (
                                <CollectionCard
                                    key={collection.id}
                                    collection={collection}
                                    showProgress={user !== null}
                                    className="w-[250px] shrink-0 md:w-auto"
                                />
                            ))}
                        </div>
                    </section>
                )}
            </div>

            {activity && (
                <aside className="hidden w-[304px] shrink-0 flex-col gap-8 xl:flex">
                    <StreakCard activity={activity} />
                    <GoalCard activity={activity} />
                </aside>
            )}
        </div>
    );
}
