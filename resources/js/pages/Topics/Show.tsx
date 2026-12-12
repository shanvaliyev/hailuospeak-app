import { Link } from '@inertiajs/react';
import { ArrowRight, Play } from 'lucide-react';

import { CatalogHeader, LessonList } from '@/components/lesson-list';
import { Button } from '@/components/ui/button';
import type { LessonCard, ResumeCard, Subtopic, TopicTag } from '@/types';

interface Props {
    topic: TopicTag;
    subtopics: Subtopic[];
    lessons: LessonCard[];
    resume: ResumeCard | null;
}

function ResumePill({ resume }: { resume: ResumeCard }) {
    return (
        <Link
            href={`/lessons/${resume.lesson_id}`}
            className="flex shrink-0 items-center gap-3 rounded-[20px] bg-ink p-2.5 pr-3.5 lg:w-[440px]"
        >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-ink">
                <Play className="size-3.5 fill-current" />
            </span>
            <span className="flex min-w-0 grow flex-col">
                <span className="truncate text-xs font-bold tracking-wide text-white/60 uppercase">
                    {resume.next_position ? (
                        <>
                            <span className="hidden sm:inline">Pick up at </span>
                            sentence {resume.next_position} of {resume.sentence_count}
                        </>
                    ) : (
                        'Pick up where you left off'
                    )}
                </span>
                <span className="truncate font-display text-md font-bold text-white">{resume.title}</span>
            </span>
            <Button asChild variant="hard-white" size="lg">
                <span>
                    Resume
                    <ArrowRight strokeWidth={2.5} />
                </span>
            </Button>
        </Link>
    );
}

export default function TopicShow({ topic, subtopics, lessons, resume }: Props) {
    return (
        <div className="flex flex-col gap-6">
            <CatalogHeader
                icon={topic.icon}
                tint={topic.tint}
                title={topic.name}
                lessons={lessons}
                action={resume && <ResumePill resume={resume} />}
            />
            <LessonList
                key={topic.id}
                lessons={lessons}
                subtopics={subtopics}
                empty="No lessons in this topic yet. Check back soon."
            />
        </div>
    );
}
