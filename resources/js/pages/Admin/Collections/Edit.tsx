import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, Search, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';

import {
    type Collection,
    ConfirmDialog,
    type Confirmation,
    Field,
    StatusBadge,
    TopicMark,
    orNull,
    toastErrors,
} from '@/components/admin';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { cn } from '@/lib/utils';
import type { Lesson } from '@/types';

interface Props {
    collection: Collection | null;
    lesson_ids: number[];
    lessons: Lesson[];
}

export default function Edit({ collection, lesson_ids, lessons }: Props) {
    const { topics } = usePage().props;
    const form = useForm({
        name: collection?.name ?? '',
        description: collection?.description ?? '',
        lesson_ids,
    });
    const [query, setQuery] = useState('');
    const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

    const topicOf = (lesson: Lesson) => topics.find((topic) => topic.id === lesson.topic_id);
    const topicName = (lesson: Lesson) => topicOf(lesson)?.name ?? '';
    const visible = lessons.filter((lesson) =>
        `${lesson.title} ${lesson.chinese_title ?? ''} ${topicName(lesson)}`
            .toLowerCase()
            .includes(query.toLowerCase()),
    );
    const selectedCount = form.data.lesson_ids.length;
    const liveCount = lessons.filter(
        (lesson) => form.data.lesson_ids.includes(lesson.id) && lesson.status === 'published',
    ).length;

    function toggleLesson(id: number) {
        form.setData((data) => ({
            ...data,
            lesson_ids: data.lesson_ids.includes(id)
                ? data.lesson_ids.filter((other) => other !== id)
                : [...data.lesson_ids, id],
        }));
    }

    function submit(event: FormEvent) {
        event.preventDefault();
        form.transform((data) => ({ ...data, description: orNull(data.description) }));

        if (collection) {
            form.put(`/admin/collections/${collection.id}`);
        } else {
            form.post('/admin/collections');
        }
    }

    function destroyCollection() {
        if (!collection) {
            return;
        }

        setConfirmation({
            title: `Delete “${collection.name}”?`,
            description: 'Lessons inside it are not deleted.',
            confirmLabel: 'Delete',
            destructive: true,
            onConfirm: () => router.delete(`/admin/collections/${collection.id}`, { onError: toastErrors }),
        });
    }

    return (
        <form onSubmit={submit} className="flex flex-col" noValidate>
            <Head title={collection ? `Studio · ${collection.name}` : 'Studio · New collection'} />
            <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />

            <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b bg-background/95 px-8 backdrop-blur">
                <div className="flex min-w-0 items-center gap-3">
                    <Link
                        href="/admin/collections"
                        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-3.5" />
                        Collections
                    </Link>
                    <span className="text-muted-foreground/40">/</span>
                    <h1 className="truncate font-display text-md font-bold tracking-tight text-ink">
                        {form.data.name || (collection ? 'Edit collection' : 'New collection')}
                    </h1>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                    {collection && (
                        <Button type="button" variant="outline" size="sm" onClick={destroyCollection}>
                            <Trash2 data-icon="inline-start" />
                            Delete
                        </Button>
                    )}
                    <Button type="submit" size="sm" disabled={form.processing}>
                        {form.processing ? 'Saving…' : collection ? 'Save collection' : 'Create collection'}
                    </Button>
                </div>
            </header>

            <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-8 pt-8 pb-32">
                <section className="flex flex-col gap-4">
                    <Field label="Name" error={form.errors.name}>
                        <Input
                            value={form.data.name}
                            aria-invalid={form.errors.name !== undefined}
                            onChange={(event) => form.setData('name', event.target.value)}
                            placeholder="Everyday Basics"
                        />
                    </Field>
                    <Field label="Description" error={form.errors.description}>
                        <Input
                            value={form.data.description}
                            aria-invalid={form.errors.description !== undefined}
                            onChange={(event) => form.setData('description', event.target.value)}
                            placeholder="Easy wins from every topic"
                        />
                    </Field>
                </section>

                <section className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="font-display text-md font-bold tracking-tight text-ink">
                            Lessons{' '}
                            <span className="font-sans text-sm font-normal text-muted-foreground">
                                · {selectedCount} selected{selectedCount > 0 && `, ${liveCount} live`}
                            </span>
                        </h2>
                        <InputGroup className="w-56">
                            <InputGroupAddon>
                                <Search className="size-3.5 text-muted-foreground/60" />
                            </InputGroupAddon>
                            <InputGroupInput
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder="Search lessons"
                                aria-label="Search lessons"
                                className="text-xs"
                            />
                        </InputGroup>
                    </div>

                    {selectedCount > 0 && liveCount === 0 && (
                        <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                            None of the selected lessons are live yet, so learners won’t see this collection.
                        </p>
                    )}

                    {lessons.length === 0 ? (
                        <p className="rounded-lg bg-muted/40 px-3 py-4 text-sm text-muted-foreground">
                            No lessons exist yet.{' '}
                            <Link href="/admin/lessons/create" className="text-primary hover:underline">
                                Create a lesson
                            </Link>{' '}
                            first, then add it here.
                        </p>
                    ) : (
                        <div className="overflow-hidden rounded-[14px] border border-line">
                            {visible.length === 0 ? (
                                <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                                    No lessons match this search.
                                </p>
                            ) : (
                                <ul className="flex max-h-[28rem] flex-col overflow-y-auto">
                                    {visible.map((lesson) => {
                                        const checked = form.data.lesson_ids.includes(lesson.id);

                                        return (
                                            <li key={lesson.id} className="border-b last:border-b-0">
                                                <label
                                                    className={cn(
                                                        'flex cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/40',
                                                        checked && 'bg-primary/[0.04]',
                                                    )}
                                                >
                                                    <Checkbox
                                                        checked={checked}
                                                        onCheckedChange={() => toggleLesson(lesson.id)}
                                                    />
                                                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                                        <span className="truncate text-base font-semibold text-ink">
                                                            {lesson.title}
                                                            {lesson.chinese_title && (
                                                                <span className="ml-2 font-normal text-muted-foreground">
                                                                    {lesson.chinese_title}
                                                                </span>
                                                            )}
                                                        </span>
                                                        <span className="flex items-center truncate text-xs text-muted-foreground">
                                                            {topicOf(lesson) && (
                                                                <TopicMark
                                                                    topic={topicOf(lesson)!}
                                                                    className="mr-1.5"
                                                                />
                                                            )}
                                                            {topicName(lesson)}
                                                            <span className="mx-1.5 text-muted-foreground/40">·</span>
                                                            <span className="tracking-wider uppercase">
                                                                {lesson.difficulty}
                                                            </span>
                                                        </span>
                                                    </span>
                                                    <StatusBadge status={lesson.status} />
                                                </label>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>
                    )}
                </section>
            </div>
        </form>
    );
}
