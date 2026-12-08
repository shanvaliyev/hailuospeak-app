import { Link, usePage } from '@inertiajs/react';
import { Plus, Star } from 'lucide-react';

import { DeleteButton, MoveButtons, PageHeader, StatusBadge, byTopic, reposition, toggle } from '@/components/admin';
import { IconTile, LevelBadge } from '@/components/catalog';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Lesson } from '@/types';

type LessonRow = Lesson & { attempts_count: number; has_audio: boolean };

function Row({ lesson, index, count }: { lesson: LessonRow; index: number; count: number }) {
    const url = `/admin/lessons/${lesson.id}`;
    const published = lesson.status === 'published';

    return (
        <TableRow>
            <TableCell className="whitespace-normal">
                <Link href={`${url}/edit`} className="flex flex-col gap-0.5">
                    <span className="text-base font-semibold text-ink">{lesson.title}</span>
                    {lesson.chinese_title && (
                        <span className="text-sm text-muted-foreground">{lesson.chinese_title}</span>
                    )}
                </Link>
            </TableCell>
            <TableCell>
                <LevelBadge>{lesson.difficulty}</LevelBadge>
            </TableCell>
            <TableCell>{lesson.sentence_count}</TableCell>
            <TableCell className={cn(!lesson.has_audio && 'text-muted-foreground')}>
                {lesson.has_audio ? 'Yes' : 'No'}
            </TableCell>
            <TableCell>{lesson.attempts_count.toLocaleString('en')}</TableCell>
            <TableCell>
                <StatusBadge status={lesson.status} />
            </TableCell>
            <TableCell>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-pressed={lesson.highlighted}
                    aria-label={`Highlight ${lesson.title} as trending`}
                    title={lesson.highlighted ? 'Trending on the home page' : 'Not highlighted'}
                    onClick={() => toggle(`${url}/highlight`, !lesson.highlighted)}
                >
                    <Star className={lesson.highlighted ? 'fill-weak text-weak' : 'text-muted-foreground'} />
                </Button>
            </TableCell>
            <TableCell>
                <div className="flex items-center justify-end gap-1">
                    <MoveButtons name={lesson.title} index={index} count={count} onMove={(to) => reposition(url, to)} />
                    <Button variant="outline" size="sm" asChild>
                        <Link href={`${url}/edit`}>Edit</Link>
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-[84px]"
                        onClick={() => toggle(`${url}/publication`, !published)}
                    >
                        {published ? 'Unpublish' : 'Publish'}
                    </Button>
                    <DeleteButton
                        url={url}
                        name={lesson.title}
                        description="The lesson and its sentences are removed for good. A lesson learners have practised can only be unpublished."
                    />
                </div>
            </TableCell>
        </TableRow>
    );
}

export default function Index({ lessons }: { lessons: LessonRow[] }) {
    const { topics } = usePage().props;
    const published = lessons.filter((lesson) => lesson.status === 'published').length;

    return (
        <div className="flex flex-col gap-8">
            <PageHeader title="Lessons" note={`${plural(lessons.length, 'lesson')} · ${published} published`}>
                <Button asChild>
                    <Link href="/admin/lessons/create">
                        <Plus />
                        New lesson
                    </Link>
                </Button>
            </PageHeader>

            {topics.length === 0 && (
                <p className="text-base text-muted-foreground">
                    Lessons are grouped by topic.{' '}
                    <Link href="/admin/topics" className="font-semibold text-ink underline underline-offset-4">
                        Add a topic
                    </Link>{' '}
                    first.
                </p>
            )}

            {byTopic(topics, lessons).map(({ topic, lessons: rows }) => (
                <section key={topic.id} className="flex flex-col gap-3">
                    <div className="flex items-center gap-3">
                        <IconTile icon={topic.icon} tint={topic.tint} className="size-9 rounded-[10px]" />
                        <h2 className="font-display text-md font-bold text-ink">{topic.name}</h2>
                        <span className="text-sm text-muted-foreground">{plural(rows.length, 'lesson')}</span>
                    </div>
                    {rows.length === 0 ? (
                        <p className="rounded-[14px] border border-dashed border-line px-4 py-5 text-sm text-muted-foreground">
                            No lessons in this topic yet.
                        </p>
                    ) : (
                        <div className="rounded-[14px] border border-line px-2">
                            <Table className="min-w-[940px] table-fixed">
                                <TableHeader>
                                    <TableRow className="hover:bg-transparent">
                                        <TableHead className="font-semibold text-muted-foreground">Lesson</TableHead>
                                        <TableHead className="w-16 font-semibold text-muted-foreground">
                                            Level
                                        </TableHead>
                                        <TableHead className="w-24 font-semibold text-muted-foreground">
                                            Sentences
                                        </TableHead>
                                        <TableHead className="w-16 font-semibold text-muted-foreground">
                                            Audio
                                        </TableHead>
                                        <TableHead className="w-24 font-semibold text-muted-foreground">
                                            Attempts
                                        </TableHead>
                                        <TableHead className="w-28 font-semibold text-muted-foreground">
                                            Status
                                        </TableHead>
                                        <TableHead className="w-20 font-semibold text-muted-foreground">
                                            Trending
                                        </TableHead>
                                        <TableHead className="w-[260px]">
                                            <span className="sr-only">Actions</span>
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {rows.map((lesson, index) => (
                                        <Row key={lesson.id} lesson={lesson} index={index} count={rows.length} />
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </section>
            ))}
        </div>
    );
}
