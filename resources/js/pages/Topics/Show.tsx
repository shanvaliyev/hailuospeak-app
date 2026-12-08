import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, Play } from 'lucide-react';

import { CollectionCard, SectionHeading } from '@/components/catalog';
import { CatalogHero, LessonList, lessonStats } from '@/components/lesson-list';
import { Button } from '@/components/ui/button';
import { DIFFICULTIES, levelRange, plural } from '@/lib/format';
import type { CollectionTile, LessonCard, ResumeCard, Topic } from '@/types';

interface Props {
    topic: Topic;
    lessons: LessonCard[];
    collections: CollectionTile[];
    resume: ResumeCard | null;
}

function ResumeBanner({ resume }: { resume: ResumeCard }) {
    const percent = Math.round((resume.recorded / Math.max(resume.sentence_count, 1)) * 100);

    return (
        <section className="flex flex-col gap-5 rounded-[20px] bg-ink p-5 sm:flex-row sm:items-center sm:px-[22px]">
            <div className="flex min-w-0 grow items-center gap-5">
                <span className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-white text-ink">
                    <Play className="size-4 fill-current" />
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-xs font-bold tracking-wide text-white/60 uppercase">
                        Pick up where you left off
                    </span>
                    <span className="truncate font-display text-[22px] leading-7 font-black tracking-tight text-white">
                        {resume.title}
                    </span>
                    <span className="text-sm text-white/70">
                        {resume.next_position && `Up next · sentence ${resume.next_position} · `}
                        {resume.difficulty.toUpperCase()}
                    </span>
                </div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
                <span className="hidden h-2 w-40 rounded-full bg-white/20 md:flex">
                    <span className="rounded-full bg-primary" style={{ width: `${percent}%` }} />
                </span>
                <span className="grow text-sm font-bold text-white sm:grow-0 sm:pr-3">
                    {resume.recorded} of {resume.sentence_count}
                </span>
                <Button asChild variant="hard-white" size="xl">
                    <Link href={`/lessons/${resume.lesson_id}`}>
                        Resume
                        <ArrowRight strokeWidth={2.5} />
                    </Link>
                </Button>
            </div>
        </section>
    );
}

export default function TopicShow({ topic, lessons, collections, resume }: Props) {
    const { user } = usePage().props.auth;
    const levels = DIFFICULTIES.filter((level) => lessons.some((lesson) => lesson.difficulty === level));
    const sentences = lessons.reduce((sum, lesson) => sum + lesson.sentence_count, 0);

    return (
        <div className="flex flex-col gap-8">
            <CatalogHero
                tint={topic.tint}
                icon={topic.icon}
                eyebrow={`Topic · ${plural(lessons.length, 'lesson')}`}
                title={topic.name}
                description={topic.description}
                chips={[
                    levels.length ? levelRange([levels[0], levels[levels.length - 1]]) : null,
                    plural(sentences, 'sentence'),
                    collections.length ? plural(collections.length, 'collection') : null,
                ]}
                stats={user && lessons.length ? lessonStats(lessons) : null}
            />

            {resume && <ResumeBanner resume={resume} />}

            {collections.length > 0 && (
                <section className="flex flex-col gap-4">
                    <SectionHeading
                        title={`Collections in ${topic.name}`}
                        action={
                            <Link
                                href="/collections"
                                className="text-[14px] font-semibold text-muted-foreground hover:text-ink"
                            >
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

            <section className="flex flex-col gap-4">
                <SectionHeading title={`All ${topic.name} lessons`} />
                <LessonList lessons={lessons} empty="No lessons in this topic yet. Check back soon." />
            </section>
        </div>
    );
}
