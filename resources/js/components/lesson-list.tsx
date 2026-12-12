import { usePage } from '@inertiajs/react';
import { type ReactNode, useState } from 'react';

import { IconTile, LessonRow } from '@/components/catalog';
import { FilterChips, Segmented } from '@/components/segmented';
import { DIFFICULTIES, plural } from '@/lib/format';
import type { Difficulty, LessonCard, Subtopic, Tint } from '@/types';

function isDone(lesson: LessonCard): boolean {
    return lesson.progress.status === 'done';
}

/** `14 lessons · 6 done · average score 89`, leaving out what the learner has not earned yet. */
function summary(lessons: LessonCard[]): string {
    const scores = lessons.flatMap((lesson) =>
        lesson.progress.status === 'done' && lesson.progress.score !== null ? [lesson.progress.score] : [],
    );
    const done = lessons.filter(isDone).length;
    const average = scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null;

    return [
        plural(lessons.length, 'lesson'),
        done > 0 ? `${done} done` : null,
        average !== null ? `average score ${average}` : null,
    ]
        .filter((part) => part !== null)
        .join(' · ');
}

/** The title of a topic or collection page. It stays small so the lessons start right under it. */
export function CatalogHeader({
    icon,
    tint,
    title,
    lessons,
    action,
}: {
    icon: string;
    tint: Tint;
    title: string;
    lessons: LessonCard[];
    action?: ReactNode;
}) {
    return (
        <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-4">
                <IconTile icon={icon} tint={tint} className="size-14 rounded-[16px]" />
                <div className="flex min-w-0 flex-col gap-0.5">
                    <h1 className="font-display text-[30px] leading-9 font-black tracking-tight text-ink sm:text-[40px] sm:leading-[44px]">
                        {title}
                    </h1>
                    <span className="text-sm text-muted-foreground">{summary(lessons)}</span>
                </div>
            </div>
            {action}
        </header>
    );
}

type Show = 'all' | 'todo' | 'done';

/**
 * Lesson rows under their filters. Given the subtopics the lessons sit in, it filters by them and groups the rows
 * under their names. Filtering happens in the browser: the lists are short.
 */
export function LessonList({
    lessons,
    subtopics = [],
    showCollections = true,
    empty,
}: {
    lessons: LessonCard[];
    subtopics?: Subtopic[];
    showCollections?: boolean;
    empty: ReactNode;
}) {
    const { user } = usePage().props.auth;
    const [subtopicIds, setSubtopicIds] = useState<number[]>([]);
    const [levels, setLevels] = useState<Difficulty[]>([]);
    const [tags, setTags] = useState<string[]>([]);
    const [show, setShow] = useState<Show>('all');

    if (lessons.length === 0) {
        return <p className="py-10 text-center text-muted-foreground">{empty}</p>;
    }

    const lessonsIn = (subtopic: Subtopic, among: LessonCard[]) =>
        among.filter((lesson) => lesson.subtopic_id === subtopic.id);
    const usedSubtopics = subtopics.filter((subtopic) => lessonsIn(subtopic, lessons).length > 0);
    const usedLevels = DIFFICULTIES.filter((level) => lessons.some((lesson) => lesson.difficulty === level));
    const usedTags = [...new Set(lessons.flatMap((lesson) => lesson.tags))].sort((a, b) => a.localeCompare(b));

    const filtered = lessons.filter(
        (lesson) =>
            (subtopicIds.length === 0 || subtopicIds.includes(lesson.subtopic_id)) &&
            (levels.length === 0 || levels.includes(lesson.difficulty)) &&
            (tags.length === 0 || lesson.tags.some((tag) => tags.includes(tag))),
    );
    const doneCount = filtered.filter(isDone).length;
    const visible = filtered.filter((lesson) => show === 'all' || (show === 'done') === isDone(lesson));

    const rows = (among: LessonCard[]) =>
        among.map((lesson) => <LessonRow key={lesson.id} lesson={lesson} showCollections={showCollections} />);

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-4 border-b border-line pb-5 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex min-w-0 flex-col gap-2">
                    {usedSubtopics.length > 1 && (
                        <FilterChips
                            label="Subtopic"
                            value={subtopicIds}
                            onChange={setSubtopicIds}
                            options={usedSubtopics.map((subtopic) => ({
                                value: subtopic.id,
                                label: subtopic.name,
                                count: lessonsIn(subtopic, lessons).length,
                            }))}
                        />
                    )}
                    {usedLevels.length > 1 && (
                        <FilterChips
                            label="Level"
                            value={levels}
                            onChange={setLevels}
                            options={usedLevels.map((level) => ({ value: level, label: level.toUpperCase() }))}
                        />
                    )}
                    {usedTags.length > 0 && (
                        <FilterChips
                            label="Tags"
                            value={tags}
                            onChange={setTags}
                            options={usedTags.map((tag) => ({ value: tag, label: tag }))}
                        />
                    )}
                </div>
                {user && (
                    <Segmented
                        label="Show"
                        value={show}
                        onChange={setShow}
                        className="w-full shrink-0 *:flex-1 lg:w-fit lg:*:flex-none"
                        options={[
                            { value: 'all', label: `All ${filtered.length}` },
                            { value: 'todo', label: `To do ${filtered.length - doneCount}` },
                            { value: 'done', label: `Done ${doneCount}` },
                        ]}
                    />
                )}
            </div>

            {visible.length === 0 && (
                <p className="py-10 text-center text-muted-foreground">Nothing here with those filters.</p>
            )}
            {usedSubtopics.length > 1 ? (
                usedSubtopics
                    .map((subtopic) => ({ subtopic, lessons: lessonsIn(subtopic, visible) }))
                    .filter((group) => group.lessons.length > 0)
                    .map((group) => {
                        const done = group.lessons.filter(isDone).length;

                        return (
                            <section key={group.subtopic.id} className="flex flex-col">
                                <div className="flex items-baseline gap-3 border-b border-line pb-2.5">
                                    <h2 className="font-display text-[22px] leading-7 font-bold tracking-[-0.01em] text-ink">
                                        {group.subtopic.name}
                                    </h2>
                                    <span className="text-sm text-muted-foreground">
                                        {plural(group.lessons.length, 'lesson')}
                                        {done > 0 && ` · ${done} done`}
                                    </span>
                                </div>
                                {rows(group.lessons)}
                            </section>
                        );
                    })
            ) : (
                <div>{rows(visible)}</div>
            )}
        </div>
    );
}
