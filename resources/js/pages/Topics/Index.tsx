import { Link, router, usePage } from '@inertiajs/react';
import { ArrowRight, Search } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import { CollectionCard, IconTile, LessonRow, ProgressBar, SectionHeading } from '@/components/catalog';
import { plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { CollectionTile, LessonCard, Topic } from '@/types';

interface Props {
    lessons: LessonCard[];
    collections: CollectionTile[];
    search: string | null;
}

/** A topic with the one lesson to open next, so a learner can start from here without browsing. */
function TopicCard({ topic, lessons, showProgress }: { topic: Topic; lessons: LessonCard[]; showProgress: boolean }) {
    const groups = topic.subtopics
        .map((subtopic) => ({ subtopic, lessons: lessons.filter((lesson) => lesson.subtopic_id === subtopic.id) }))
        .filter((group) => group.lessons.length > 0);
    const open = groups.flatMap((group) => group.lessons).filter((lesson) => !lesson.is_locked);
    const done = lessons.filter((lesson) => lesson.progress.status === 'done').length;
    const next =
        open.find((lesson) => lesson.progress.status === 'in_progress') ??
        open.find((lesson) => lesson.progress.status === 'new');

    let kicker = done === lessons.length ? 'All done' : 'Members only';
    if (next?.progress.status === 'in_progress') {
        kicker = `Continue · ${next.progress.recorded} of ${next.sentence_count}`;
    } else if (next) {
        kicker = done === 0 ? 'Start with' : 'Up next';
    }
    const continuing = next?.progress.status === 'in_progress';

    return (
        <article
            className={`tint-${topic.tint} flex flex-col rounded-[18px] border border-line transition-colors hover:border-ink`}
        >
            <Link href={`/topics/${topic.id}`} className="flex grow flex-col gap-4 p-5">
                <span className="flex items-center gap-3.5">
                    <IconTile icon={topic.icon} tint={topic.tint} />
                    <span className="flex min-w-0 grow flex-col gap-2">
                        <span className="flex items-baseline justify-between gap-3">
                            <span className="truncate font-display text-[22px] leading-7 font-bold tracking-tight text-ink">
                                {topic.name}
                            </span>
                            <span className="shrink-0 text-sm text-muted-foreground">
                                {showProgress && done > 0
                                    ? `${done} of ${lessons.length} done`
                                    : plural(lessons.length, 'lesson')}
                            </span>
                        </span>
                        {showProgress && (
                            <ProgressBar value={done} max={lessons.length} barClassName="bg-(--tint-ink)" />
                        )}
                    </span>
                </span>
                <span className="flex flex-wrap gap-1.5">
                    {groups.map((group) => (
                        <span
                            key={group.subtopic.id}
                            className="flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-sm text-ink"
                        >
                            {group.subtopic.name}
                            <span className="text-xs text-muted-foreground">{group.lessons.length}</span>
                        </span>
                    ))}
                </span>
            </Link>
            <Link
                href={next ? `/lessons/${next.id}` : `/topics/${topic.id}`}
                className="group flex items-center justify-between gap-3 border-t border-line px-5 py-4"
            >
                <span className="flex min-w-0 flex-col gap-0.5">
                    <span
                        className={cn(
                            'text-xs font-bold tracking-wide uppercase',
                            continuing ? 'text-primary-strong' : 'text-muted-foreground',
                        )}
                    >
                        {kicker}
                    </span>
                    <span className="truncate font-display text-md font-bold text-ink">
                        {next?.title ?? 'See all lessons'}
                    </span>
                </span>
                <span
                    className={cn(
                        'flex size-8 shrink-0 items-center justify-center rounded-full text-white transition-transform group-hover:translate-x-0.5',
                        continuing ? 'bg-primary' : 'bg-ink',
                    )}
                >
                    <ArrowRight className="size-4" strokeWidth={2.5} />
                </span>
            </Link>
        </article>
    );
}

export default function TopicsIndex({ lessons, collections, search }: Props) {
    const { topics, auth } = usePage().props;
    const [query, setQuery] = useState(search ?? '');

    const lessonsIn = (topic: Topic) => lessons.filter((lesson) => lesson.topic.id === topic.id);
    const stocked = topics.filter((topic) => lessonsIn(topic).length > 0);

    function submit(event: FormEvent) {
        event.preventDefault();
        router.get('/topics', { search: query.trim() || undefined }, { preserveState: true, replace: true });
    }

    return (
        <div className="flex flex-col gap-8">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-col gap-x-4 gap-y-1 sm:flex-row sm:items-baseline">
                    <h1 className="font-display text-[36px] leading-10 font-black tracking-tight text-ink sm:text-[48px] sm:leading-[52px]">
                        Topics
                    </h1>
                    {search === null && (
                        <span className="text-sm text-muted-foreground">
                            {plural(lessons.length, 'lesson')} across {plural(stocked.length, 'topic')}
                        </span>
                    )}
                </div>
                <form role="search" className="relative sm:w-[300px]" onSubmit={submit}>
                    <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted-foreground" />
                    <input
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Search sentences or lessons"
                        aria-label="Search sentences or lessons"
                        className="h-11 w-full rounded-[12px] border border-line pr-4 pl-11 text-base text-ink outline-none placeholder:text-muted-foreground focus:border-ink"
                    />
                </form>
            </header>

            {search !== null ? (
                <section className="flex flex-col gap-4">
                    <SectionHeading
                        title={`${plural(lessons.length, 'lesson')} for “${search}”`}
                        action={
                            <Link
                                href="/topics"
                                className="text-[14px] font-semibold text-muted-foreground hover:text-ink"
                            >
                                Clear search
                            </Link>
                        }
                    />
                    {lessons.length === 0 ? (
                        <p className="py-10 text-center text-muted-foreground">
                            No lesson or sentence has that in it. Try another word.
                        </p>
                    ) : (
                        <div className="border-t border-line">
                            {lessons.map((lesson) => (
                                <LessonRow key={lesson.id} lesson={lesson} />
                            ))}
                        </div>
                    )}
                </section>
            ) : (
                <>
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {stocked.map((topic) => (
                            <TopicCard
                                key={topic.id}
                                topic={topic}
                                lessons={lessonsIn(topic)}
                                showProgress={auth.user !== null}
                            />
                        ))}
                    </div>

                    {collections.length > 0 && (
                        <section className="flex flex-col gap-4">
                            <SectionHeading
                                title="Collections"
                                note="Sets of lessons picked to go together, from any topic"
                            />
                            <div className="-mx-5 flex gap-4 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-3 md:px-0">
                                {collections.map((collection) => (
                                    <CollectionCard
                                        key={collection.id}
                                        collection={collection}
                                        showProgress={auth.user !== null}
                                        className="w-[250px] shrink-0 md:w-auto"
                                    />
                                ))}
                            </div>
                        </section>
                    )}
                </>
            )}
        </div>
    );
}
