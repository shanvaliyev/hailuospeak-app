import { Link, router, usePage } from '@inertiajs/react';
import { ArrowRight, Search } from 'lucide-react';
import { useState } from 'react';

import { IconTile, LessonGridCard, LessonRow, LevelBadge, ProgressBar, lessonMeta, quoted } from '@/components/catalog';
import { LevelFilter } from '@/components/segmented';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { Difficulty, LessonCard, ResumeCard } from '@/types';

type Sort = 'recommended' | 'newest' | 'shortest';

interface Filters {
    topic: number | null;
    levels: Difficulty[];
    search: string | null;
    sort: Sort;
}

interface Props {
    lessons: LessonCard[];
    filters: Filters;
    total: number;
    resume: ResumeCard | null;
}

const SORTS: Record<Sort, string> = { recommended: 'Recommended', newest: 'Newest', shortest: 'Shortest' };

function FeaturedLesson({ lesson, className }: { lesson: LessonCard; className?: string }) {
    return (
        <Link
            href={`/lessons/${lesson.id}`}
            className={cn('flex flex-col justify-between gap-8 rounded-[24px] bg-ink p-6 sm:p-8', className)}
        >
            <span className="flex flex-col gap-5">
                <span className="flex flex-wrap items-center justify-between gap-3">
                    <span className="flex items-center gap-3">
                        <span className="-rotate-2 rounded-[6px] bg-primary px-2.5 py-1 text-xs font-bold tracking-wide text-white uppercase">
                            Start here
                        </span>
                        <span className="text-sm font-bold tracking-wide text-white/60 uppercase">
                            {lesson.topic.name} · {lesson.difficulty}
                        </span>
                    </span>
                    <span className="text-sm text-white/60">{lessonMeta(lesson)}</span>
                </span>
                <span className="flex flex-col gap-2.5">
                    <span className="font-display text-[26px] leading-8 font-black tracking-tight text-white sm:text-[30px] sm:leading-9">
                        {lesson.title}
                    </span>
                    <span className="max-w-[520px] text-md text-white/70">{quoted(lesson.preview)}</span>
                </span>
            </span>
            <span className="flex justify-end">
                <span className="flex h-[46px] items-center gap-2.5 rounded-[12px] bg-primary px-5 text-base font-bold text-white shadow-[3px_3px_0_#fff]">
                    Start lesson
                    <ArrowRight className="size-4" strokeWidth={2.5} />
                </span>
            </span>
        </Link>
    );
}

function ResumeLesson({ resume, className }: { resume: ResumeCard; className?: string }) {
    return (
        <Link
            href={`/lessons/${resume.lesson_id}`}
            className={cn(
                'flex flex-col justify-between gap-8 rounded-[24px] border-2 border-primary bg-primary-soft p-[22px]',
                className,
            )}
        >
            <span className="flex flex-col gap-4">
                <span className="flex items-start justify-between">
                    <IconTile icon={resume.topic.icon} tint="gray" plain />
                    <LevelBadge className="bg-white">{resume.difficulty}</LevelBadge>
                </span>
                <span className="flex flex-col gap-1.5">
                    <span className="text-xs font-bold tracking-wide text-primary-strong uppercase">
                        {resume.topic.name} · In progress
                    </span>
                    <span className="font-display text-[20px] leading-[25px] font-bold text-ink">{resume.title}</span>
                </span>
            </span>
            <span className="flex flex-col gap-2.5">
                <span className="flex items-baseline justify-between text-sm font-bold text-ink">
                    <span>
                        {resume.recorded} of {resume.sentence_count}
                    </span>
                    <span>Resume</span>
                </span>
                <ProgressBar value={resume.recorded} max={resume.sentence_count} className="bg-primary/20" />
            </span>
        </Link>
    );
}

export default function LessonsIndex({ lessons, filters, total, resume }: Props) {
    const { topics } = usePage().props;
    const [search, setSearch] = useState(filters.search ?? '');

    function apply(change: Partial<Filters>) {
        const next = { ...filters, ...change };

        router.get(
            '/lessons',
            {
                topic: next.topic ?? undefined,
                levels: next.levels,
                search: next.search?.trim() || undefined,
                sort: next.sort === 'recommended' ? undefined : next.sort,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    }

    const unfiltered = !filters.topic && filters.levels.length === 0 && !filters.search;
    const featured = unfiltered
        ? lessons.find((lesson) => lesson.progress.status === 'new' && !lesson.is_locked)
        : undefined;
    const rest = lessons.filter((lesson) => lesson !== featured);

    return (
        <div className="flex flex-col gap-6">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <h1 className="font-display text-[36px] leading-10 font-black tracking-tight text-ink sm:text-[48px] sm:leading-[52px]">
                    Lessons
                </h1>
                <form
                    role="search"
                    className="relative sm:w-[300px]"
                    onSubmit={(event) => {
                        event.preventDefault();
                        apply({ search });
                    }}
                >
                    <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted-foreground" />
                    <input
                        type="search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search sentences or lessons"
                        aria-label="Search sentences or lessons"
                        className="h-11 w-full rounded-[12px] border border-line pr-4 pl-11 text-base text-ink outline-none placeholder:text-muted-foreground focus:border-ink"
                    />
                </form>
            </header>

            <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                    <div className="-mx-5 flex gap-2 overflow-x-auto px-5 lg:mx-0 lg:flex-wrap lg:px-0">
                        {[{ id: null, name: 'All topics' }, ...topics].map((topic) => (
                            <Button
                                key={topic.id ?? 'all'}
                                variant="pill"
                                aria-pressed={filters.topic === topic.id}
                                onClick={() => apply({ topic: topic.id })}
                                className="h-10 px-4 text-[14px]"
                            >
                                {topic.name}
                            </Button>
                        ))}
                    </div>
                    <div className="flex shrink-0 items-center justify-between gap-4">
                        <span className="text-sm text-muted-foreground">
                            Showing {lessons.length} of {total}
                        </span>
                        <Select value={filters.sort} onValueChange={(sort) => apply({ sort: sort as Sort })}>
                            <SelectTrigger
                                aria-label="Sort lessons"
                                className="border-0 px-0 text-[14px] font-bold text-ink shadow-none"
                            >
                                <span>
                                    Sort: <SelectValue />
                                </span>
                            </SelectTrigger>
                            <SelectContent align="end">
                                {Object.entries(SORTS).map(([value, label]) => (
                                    <SelectItem key={value} value={value}>
                                        {label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </div>
                <LevelFilter value={filters.levels} onChange={(levels) => apply({ levels })} />
            </div>

            {(featured || resume) && (
                <div className="grid gap-4 lg:grid-cols-3">
                    {resume && <ResumeLesson resume={resume} className="lg:order-2" />}
                    {featured && (
                        <FeaturedLesson lesson={featured} className={resume ? 'lg:col-span-2' : 'lg:col-span-3'} />
                    )}
                </div>
            )}

            {lessons.length === 0 ? (
                <div className="flex flex-col items-center gap-4 rounded-[18px] border border-dashed border-[#c8c8c8] px-6 py-16 text-center">
                    <p className="font-display text-[20px] font-bold text-ink">No lessons match those filters.</p>
                    <Button variant="outline-ink" size="lg" asChild>
                        <Link href="/lessons">Clear filters</Link>
                    </Button>
                </div>
            ) : (
                <>
                    <div className="hidden gap-4 sm:grid sm:grid-cols-2 xl:grid-cols-3">
                        {rest.map((lesson) => (
                            <LessonGridCard key={lesson.id} lesson={lesson} />
                        ))}
                    </div>
                    <div className="border-t border-line sm:hidden">
                        {rest.map((lesson) => (
                            <LessonRow key={lesson.id} lesson={lesson} />
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
