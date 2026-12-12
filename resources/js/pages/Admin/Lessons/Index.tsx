import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    Check,
    CircleCheck,
    CircleDashed,
    EyeOff,
    FileAudio,
    FolderTree,
    GripVertical,
    ListTree,
    MoreHorizontal,
    Palette,
    Pencil,
    Plus,
    Search,
    Star,
    Trash2,
    X,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';

import {
    ConfirmDialog,
    type Confirmation,
    Field,
    StatusBadge,
    TopicMark,
    shortDate,
    toastErrors,
    toggle,
} from '@/components/admin';
import { LevelBadge, TOPIC_ICONS } from '@/components/catalog';
import { Segmented } from '@/components/segmented';
import { GRIP, SortableList, SortableRow, type SortableRowState } from '@/components/sortable-list';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia } from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import type { Lesson, Subtopic, Tint, Topic } from '@/types';

type LessonRow = Lesson & { attempts_count: number; has_audio: boolean };

type StatusFilter = 'all' | 'published' | 'draft';

type Counts = { total: number; published: number };

const TINTS: Tint[] = ['blue', 'green', 'pink', 'gray'];

function liveDraftLabel({ total, published }: Counts): string {
    const drafts = total - published;
    if (total === 0) {
        return 'No lessons yet';
    }

    return `${published} live${drafts > 0 ? ` · ${drafts} draft${drafts === 1 ? '' : 's'}` : ''}`;
}

/** What learners see beside a topic's name: its description, icon and colour. Its name is edited in place. */
function TopicLook({ topic, onSaved }: { topic: Topic; onSaved: () => void }) {
    const form = useForm({ description: topic.description ?? '', icon: topic.icon, tint: topic.tint });
    const chosen = 'data-[state=on]:border-foreground data-[state=on]:ring-1 data-[state=on]:ring-foreground';

    function submit(event: FormEvent) {
        event.preventDefault();
        form.transform((data) => ({ ...data, name: topic.name }));
        form.put(`/admin/topics/${topic.id}`, { preserveScroll: true, onSuccess: onSaved });
    }

    return (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            <Field label="Description" error={form.errors.description}>
                <Textarea
                    value={form.data.description}
                    aria-invalid={form.errors.description !== undefined}
                    onChange={(event) => form.setData('description', event.target.value)}
                    className="bg-background"
                />
            </Field>
            <Field label="Icon" error={form.errors.icon}>
                <ToggleGroup
                    type="single"
                    variant="outline"
                    spacing={1}
                    value={form.data.icon}
                    onValueChange={(icon) => icon && form.setData('icon', icon)}
                    aria-label="Icon"
                    className="flex-wrap"
                >
                    {Object.entries(TOPIC_ICONS).map(([name, Icon]) => (
                        <ToggleGroupItem key={name} value={name} aria-label={name} title={name} className={chosen}>
                            <Icon />
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
            </Field>
            <Field label="Colour" error={form.errors.tint}>
                <ToggleGroup
                    type="single"
                    variant="outline"
                    spacing={1}
                    value={form.data.tint}
                    onValueChange={(tint) => tint && form.setData('tint', tint as Tint)}
                    aria-label="Colour"
                    className="flex-wrap"
                >
                    {TINTS.map((tint) => (
                        <ToggleGroupItem key={tint} value={tint} className={cn(chosen, 'capitalize')}>
                            <span
                                className={`tint-${tint} size-4 rounded-full border border-(--tint-ink) bg-(--tint)`}
                            />
                            {tint}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
            </Field>
            <DialogFooter>
                <Button type="submit" disabled={form.processing}>
                    Save
                </Button>
            </DialogFooter>
        </form>
    );
}

/** One subtopic in the dialog: drag it to reorder, retype its name to rename, delete it once it holds no lessons. */
function SubtopicRow({
    subtopic,
    lessonCount,
    sortable,
}: {
    subtopic: Subtopic;
    lessonCount: number;
    sortable: SortableRowState;
}) {
    const [name, setName] = useState(subtopic.name);
    const renamed = name.trim() !== '' && name.trim() !== subtopic.name;
    const url = `/admin/subtopics/${subtopic.id}`;

    function rename(event: FormEvent) {
        event.preventDefault();
        if (renamed) {
            router.put(url, { name: name.trim() }, { preserveScroll: true, onError: toastErrors });
        }
    }

    return (
        <form
            ref={sortable.ref}
            style={sortable.style}
            onSubmit={rename}
            className={cn(
                'flex items-center gap-1.5 rounded-lg',
                sortable.isDragging && 'relative z-10 bg-background shadow-lg',
            )}
        >
            <button
                type="button"
                {...sortable.handleProps}
                aria-label={`Drag to reorder ${subtopic.name}`}
                className={cn(GRIP, 'opacity-100')}
            >
                <GripVertical className="size-3.5" />
            </button>
            <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-label={`Name of ${subtopic.name}`}
                className="h-8"
            />
            <span className="w-20 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                {lessonCount} lesson{lessonCount === 1 ? '' : 's'}
            </span>
            {renamed ? (
                <Button type="submit" size="icon-sm" variant="outline" aria-label={`Save name of ${subtopic.name}`}>
                    <Check className="size-3.5" />
                </Button>
            ) : (
                <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    disabled={lessonCount > 0}
                    title={lessonCount > 0 ? 'Move its lessons to another subtopic first' : 'Delete subtopic'}
                    aria-label={`Delete ${subtopic.name}`}
                    onClick={() => router.delete(url, { preserveScroll: true, onError: toastErrors })}
                    className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-30"
                >
                    <Trash2 className="size-3.5" />
                </Button>
            )}
        </form>
    );
}

function TopicSubtopics({ topic, lessonCount }: { topic: Topic; lessonCount: (subtopic: Subtopic) => number }) {
    const [name, setName] = useState('');

    function add(event: FormEvent) {
        event.preventDefault();
        router.post(
            `/admin/topics/${topic.id}/subtopics`,
            { name: name.trim() },
            { preserveScroll: true, onError: toastErrors, onSuccess: () => setName('') },
        );
    }

    return (
        <div className="flex flex-col gap-3">
            <SortableList items={topic.subtopics.map((subtopic) => subtopic.id)} url={(id) => `/admin/subtopics/${id}`}>
                {(orderedIds) => (
                    <div className="flex flex-col gap-1.5">
                        {orderedIds
                            .map((id) => topic.subtopics.find((subtopic) => subtopic.id === id))
                            .filter((subtopic) => subtopic !== undefined)
                            .map((subtopic) => (
                                <SortableRow key={subtopic.id} id={subtopic.id}>
                                    {(sortable) => (
                                        <SubtopicRow
                                            subtopic={subtopic}
                                            lessonCount={lessonCount(subtopic)}
                                            sortable={sortable}
                                        />
                                    )}
                                </SortableRow>
                            ))}
                    </div>
                )}
            </SortableList>
            <form onSubmit={add} className="flex items-center gap-1.5 pl-[30px]">
                <Input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="New subtopic"
                    aria-label="New subtopic"
                    className="h-8"
                />
                <Button type="submit" size="sm" variant="outline" disabled={!name.trim()}>
                    <Plus data-icon="inline-start" />
                    Add
                </Button>
            </form>
        </div>
    );
}

export default function Index({ lessons: unordered }: { lessons: LessonRow[] }) {
    const { topics } = usePage().props;
    // Learners meet lessons topic by topic, so the library lists them the same way.
    const lessons = topics.flatMap((topic) => unordered.filter((lesson) => lesson.topic_id === topic.id));

    const [topicId, setTopicId] = useState<number | null>(null);
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const [query, setQuery] = useState('');
    const [addingTopic, setAddingTopic] = useState(false);
    const [newTopic, setNewTopic] = useState('');
    const [renaming, setRenaming] = useState(false);
    const [renameValue, setRenameValue] = useState('');
    const [editingLook, setEditingLook] = useState(false);
    const [editingSubtopics, setEditingSubtopics] = useState(false);
    const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

    // A topic deleted from under the selection falls back to every lesson.
    const selected = topics.find((topic) => topic.id === topicId) ?? null;

    const counts = new Map<number, Counts>();
    for (const lesson of lessons) {
        const count = counts.get(lesson.topic_id) ?? { total: 0, published: 0 };
        count.total += 1;
        count.published += lesson.status === 'published' ? 1 : 0;
        counts.set(lesson.topic_id, count);
    }
    const countsFor = (topic: Topic): Counts => counts.get(topic.id) ?? { total: 0, published: 0 };

    const scoped = selected ? lessons.filter((lesson) => lesson.topic_id === selected.id) : lessons;
    const publishedCount = scoped.filter((lesson) => lesson.status === 'published').length;
    const visible = scoped.filter((lesson) => {
        if (statusFilter !== 'all' && lesson.status !== statusFilter) {
            return false;
        }

        const topic = topics.find((topic) => topic.id === lesson.topic_id);

        return `${lesson.title} ${lesson.chinese_title ?? ''} ${topic?.name ?? ''}`
            .toLowerCase()
            .includes(query.toLowerCase());
    });

    const tabs: { key: StatusFilter; label: string; count: number }[] = [
        { key: 'all', label: 'All', count: scoped.length },
        { key: 'published', label: 'Live', count: publishedCount },
        { key: 'draft', label: 'Drafts', count: scoped.length - publishedCount },
    ];

    // A lesson's place is its place within its topic, and dragging only makes sense while every row of it shows.
    const reorderable = selected !== null && statusFilter === 'all' && query === '';
    const columnCount = 8 + (selected ? 0 : 1) + (reorderable ? 1 : 0);
    const newLessonHref = selected ? `/admin/lessons/create?topic=${selected.id}` : '/admin/lessons/create';

    function select(id: number | null) {
        setTopicId(id);
        setRenaming(false);
    }

    function createTopic(event: FormEvent) {
        event.preventDefault();
        router.post(
            '/admin/topics',
            { name: newTopic.trim(), icon: 'book', tint: 'blue' },
            {
                preserveScroll: true,
                onError: toastErrors,
                onSuccess: () => {
                    setNewTopic('');
                    setAddingTopic(false);
                },
            },
        );
    }

    function rename(event: FormEvent) {
        event.preventDefault();
        if (!selected) {
            return;
        }

        router.put(
            `/admin/topics/${selected.id}`,
            { name: renameValue.trim(), description: selected.description, icon: selected.icon, tint: selected.tint },
            { preserveScroll: true, onError: toastErrors, onSuccess: () => setRenaming(false) },
        );
    }

    function unpublishTopic(topic: Topic) {
        const live = countsFor(topic).published;

        setConfirmation({
            title: `Unpublish “${topic.name}”?`,
            description: `All ${live} live lesson${live === 1 ? '' : 's'} go back to draft, so learners find the topic empty until a lesson goes live again.`,
            confirmLabel: 'Unpublish all',
            onConfirm: () =>
                router.delete(`/admin/topics/${topic.id}/publication`, { preserveScroll: true, onError: toastErrors }),
        });
    }

    function destroyTopic(topic: Topic) {
        setConfirmation({
            title: `Delete topic “${topic.name}”?`,
            description: 'This cannot be undone.',
            confirmLabel: 'Delete',
            destructive: true,
            onConfirm: () => router.delete(`/admin/topics/${topic.id}`, { preserveScroll: true, onError: toastErrors }),
        });
    }

    function destroyLesson(lesson: LessonRow) {
        setConfirmation({
            title: `Delete “${lesson.title}”?`,
            description: 'This cannot be undone.',
            confirmLabel: 'Delete',
            destructive: true,
            onConfirm: () =>
                router.delete(`/admin/lessons/${lesson.id}`, { preserveScroll: true, onError: toastErrors }),
        });
    }

    function lessonRow(lesson: LessonRow, sortable: SortableRowState | null) {
        const url = `/admin/lessons/${lesson.id}`;
        const topic = topics.find((topic) => topic.id === lesson.topic_id);
        const subtopic = topic?.subtopics.find((subtopic) => subtopic.id === lesson.subtopic_id);
        const published = lesson.status === 'published';

        return (
            <TableRow
                key={lesson.id}
                ref={sortable?.ref}
                style={sortable?.style}
                onClick={() => router.visit(`${url}/edit`)}
                className={cn('group cursor-pointer', sortable?.isDragging && 'relative z-10 bg-background shadow-lg')}
            >
                {sortable && (
                    <TableCell className="px-2 py-3" onClick={(event) => event.stopPropagation()}>
                        <button
                            type="button"
                            {...sortable.handleProps}
                            aria-label={`Drag to reorder ${lesson.title}`}
                            title={`Drag to reorder — learners see ${topic?.name} lessons in this order`}
                            className={GRIP}
                        >
                            <GripVertical className="size-3.5" />
                        </button>
                    </TableCell>
                )}
                <TableCell className="max-w-72 px-4 py-3">
                    <div className="flex flex-col gap-0.5">
                        <Link
                            href={`${url}/edit`}
                            onClick={(event) => event.stopPropagation()}
                            className="truncate text-base font-semibold text-ink"
                        >
                            {lesson.title}
                        </Link>
                        {lesson.chinese_title && (
                            <span className="truncate text-xs text-muted-foreground">{lesson.chinese_title}</span>
                        )}
                    </div>
                </TableCell>
                {!selected && (
                    <TableCell className="px-4 py-3 text-xs text-muted-foreground">
                        {topic && (
                            <span className="inline-flex items-center gap-1.5">
                                <TopicMark topic={topic} />
                                {topic.name}
                            </span>
                        )}
                    </TableCell>
                )}
                <TableCell className="px-4 py-3 text-xs text-muted-foreground">{subtopic?.name}</TableCell>
                <TableCell className="px-4 py-3">
                    <LevelBadge>{lesson.difficulty}</LevelBadge>
                </TableCell>
                <TableCell className="px-4 py-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                        {lesson.sentence_count}
                        {lesson.has_audio ? (
                            <FileAudio className="size-3.5 text-muted-foreground/70" aria-label="Has audio" />
                        ) : (
                            <span className="rounded bg-destructive/10 px-1 py-px text-[10px] font-medium text-destructive">
                                no audio
                            </span>
                        )}
                    </span>
                </TableCell>
                <TableCell className="px-4 py-3 text-center">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-pressed={lesson.highlighted}
                        aria-label={`Feature ${lesson.title} on home`}
                        title={
                            lesson.highlighted
                                ? 'Featured on home — click to remove'
                                : 'Feature in the trending row on home'
                        }
                        onClick={(event) => {
                            event.stopPropagation();
                            toggle(`${url}/highlight`, !lesson.highlighted);
                        }}
                        className="rounded-full"
                    >
                        <Star
                            className={cn(
                                'size-4 transition-colors',
                                lesson.highlighted
                                    ? 'fill-weak text-weak'
                                    : 'text-muted-foreground/40 group-hover:text-muted-foreground/70',
                            )}
                        />
                    </Button>
                </TableCell>
                <TableCell className="px-4 py-3">
                    <StatusBadge status={lesson.status} />
                </TableCell>
                <TableCell className="px-4 py-3 text-xs text-muted-foreground tabular-nums">
                    {shortDate(lesson.updated_at)}
                </TableCell>
                <TableCell className="px-2 py-3" onClick={(event) => event.stopPropagation()}>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Actions for ${lesson.title}`}
                            >
                                <MoreHorizontal />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem onClick={() => router.visit(`${url}/edit`)}>
                                <Pencil className="size-3.5" />
                                Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => toggle(`${url}/publication`, !published)}>
                                {published ? (
                                    <CircleDashed className="size-3.5" />
                                ) : (
                                    <CircleCheck className="size-3.5" />
                                )}
                                {published ? 'Unpublish' : 'Publish'}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                                variant="destructive"
                                disabled={lesson.attempts_count > 0}
                                onClick={() => destroyLesson(lesson)}
                            >
                                <Trash2 className="size-3.5" />
                                {lesson.attempts_count > 0 ? 'Has attempts — locked' : 'Delete'}
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </TableCell>
            </TableRow>
        );
    }

    const treeItem =
        'flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors';

    return (
        <div className="flex flex-col">
            <Head title="Studio · Library" />
            <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />

            <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b bg-background/95 px-8 backdrop-blur">
                <h1 className="font-display text-md font-bold tracking-tight text-ink">
                    Library{' '}
                    <span className="font-sans text-sm font-normal text-muted-foreground">
                        · {lessons.length} lessons
                    </span>
                </h1>
                <Button size="sm" asChild>
                    <Link href={newLessonHref}>
                        <Plus data-icon="inline-start" />
                        New lesson
                    </Link>
                </Button>
            </header>

            <div className="grid grid-cols-[240px_minmax(0,1fr)] items-start">
                <aside className="sticky top-14 flex max-h-[calc(100vh-3.5rem)] flex-col gap-1 self-start overflow-y-auto border-r px-3 py-4">
                    <button
                        type="button"
                        onClick={() => select(null)}
                        className={cn(
                            treeItem,
                            selected
                                ? 'font-medium text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                                : 'bg-muted font-semibold text-foreground',
                        )}
                    >
                        All lessons
                        <span className="text-xs text-muted-foreground tabular-nums">{lessons.length}</span>
                    </button>

                    <SortableList items={topics.map((topic) => topic.id)} url={(id) => `/admin/topics/${id}`}>
                        {(orderedIds) => (
                            <div className="flex flex-col gap-1">
                                {orderedIds
                                    .map((id) => topics.find((topic) => topic.id === id))
                                    .filter((topic) => topic !== undefined)
                                    .map((topic) => {
                                        const active = selected?.id === topic.id;

                                        return (
                                            <SortableRow key={topic.id} id={topic.id}>
                                                {({ ref, style, handleProps, isDragging }) => (
                                                    <div
                                                        ref={ref}
                                                        style={style}
                                                        className={cn(
                                                            'group relative flex items-center rounded-lg transition-colors',
                                                            active ? 'bg-muted' : 'hover:bg-muted/60',
                                                            isDragging && 'z-10 bg-background shadow-lg',
                                                        )}
                                                    >
                                                        <button
                                                            type="button"
                                                            onClick={() => select(topic.id)}
                                                            className={cn(
                                                                'flex min-w-0 flex-1 items-center gap-2 py-1.5 pr-2.5 pl-2.5 text-left text-sm',
                                                                active
                                                                    ? 'font-semibold text-foreground'
                                                                    : 'font-medium text-muted-foreground hover:text-foreground',
                                                            )}
                                                        >
                                                            <TopicMark topic={topic} />
                                                            <span className="min-w-0 flex-1 truncate">
                                                                {topic.name}
                                                            </span>
                                                            <span className="shrink-0 text-xs font-normal text-muted-foreground tabular-nums transition-opacity group-hover:opacity-0">
                                                                {countsFor(topic).total}
                                                            </span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            {...handleProps}
                                                            aria-label={`Drag to reorder ${topic.name}`}
                                                            title="Drag to reorder — learners see topics in this order"
                                                            className={cn(GRIP, 'absolute right-1.5')}
                                                        >
                                                            <GripVertical className="size-3.5" />
                                                        </button>
                                                    </div>
                                                )}
                                            </SortableRow>
                                        );
                                    })}
                            </div>
                        )}
                    </SortableList>

                    <div className="pt-2">
                        {addingTopic ? (
                            <form onSubmit={createTopic} className="flex items-center gap-1.5">
                                <Input
                                    autoFocus
                                    value={newTopic}
                                    onChange={(event) => setNewTopic(event.target.value)}
                                    placeholder="New topic"
                                    aria-label="New topic"
                                    className="h-8"
                                />
                                <Button
                                    type="submit"
                                    size="icon-sm"
                                    variant="outline"
                                    aria-label="Add topic"
                                    disabled={!newTopic.trim()}
                                >
                                    <Check className="size-3.5" />
                                </Button>
                                <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    aria-label="Cancel"
                                    onClick={() => {
                                        setAddingTopic(false);
                                        setNewTopic('');
                                    }}
                                >
                                    <X className="size-3.5" />
                                </Button>
                            </form>
                        ) : (
                            <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                onClick={() => setAddingTopic(true)}
                                className="rounded-full text-muted-foreground"
                            >
                                <Plus data-icon="inline-start" />
                                New topic
                            </Button>
                        )}
                    </div>
                </aside>

                <div className="flex min-w-0 flex-col gap-4 px-8 py-6">
                    {selected && (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line bg-card px-4 py-3">
                            {renaming ? (
                                <form onSubmit={rename} className="flex flex-1 items-center gap-2">
                                    <Input
                                        autoFocus
                                        value={renameValue}
                                        onChange={(event) => setRenameValue(event.target.value)}
                                        aria-label="Topic name"
                                        className="h-8 max-w-xs"
                                    />
                                    <Button
                                        type="submit"
                                        size="icon-sm"
                                        variant="outline"
                                        aria-label="Save name"
                                        disabled={!renameValue.trim()}
                                    >
                                        <Check className="size-3.5" />
                                    </Button>
                                    <Button
                                        type="button"
                                        size="icon-sm"
                                        variant="ghost"
                                        aria-label="Cancel rename"
                                        onClick={() => setRenaming(false)}
                                    >
                                        <X className="size-3.5" />
                                    </Button>
                                </form>
                            ) : (
                                <div className="flex min-w-0 items-center gap-2.5">
                                    <TopicMark topic={selected} className="size-4" />
                                    <h2 className="truncate font-display text-md font-bold tracking-tight text-ink">
                                        {selected.name}
                                    </h2>
                                    <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                                        {liveDraftLabel(countsFor(selected))}
                                    </span>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-xs"
                                        onClick={() => {
                                            setRenameValue(selected.name);
                                            setRenaming(true);
                                        }}
                                        aria-label={`Rename ${selected.name}`}
                                        className="rounded-full text-muted-foreground/60"
                                    >
                                        <Pencil className="size-3" />
                                    </Button>
                                </div>
                            )}

                            <div className="flex shrink-0 items-center gap-1">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => setEditingLook(true)}
                                    title="Icon, colour and description"
                                    aria-label={`Icon, colour and description of ${selected.name}`}
                                    className="shrink-0 rounded-full text-muted-foreground"
                                >
                                    <Palette className="size-3.5" />
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setEditingSubtopics(true)}
                                    className="shrink-0 rounded-full text-muted-foreground"
                                >
                                    <ListTree data-icon="inline-start" />
                                    Subtopics
                                    <span className="tabular-nums opacity-60">{selected.subtopics.length}</span>
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => unpublishTopic(selected)}
                                    disabled={countsFor(selected).published === 0}
                                    title={
                                        countsFor(selected).published === 0
                                            ? 'This topic has no live lessons'
                                            : 'Unpublish all lessons in this topic'
                                    }
                                    aria-label={`Unpublish all lessons in ${selected.name}`}
                                    className="shrink-0 rounded-full text-muted-foreground disabled:opacity-30"
                                >
                                    <EyeOff className="size-3.5" />
                                </Button>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    onClick={() => destroyTopic(selected)}
                                    disabled={countsFor(selected).total > 0}
                                    title={
                                        countsFor(selected).total > 0
                                            ? 'This topic still has lessons and can’t be deleted'
                                            : 'Delete topic'
                                    }
                                    aria-label={`Delete ${selected.name}`}
                                    className="shrink-0 rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-30"
                                >
                                    <Trash2 className="size-3.5" />
                                </Button>
                            </div>

                            <Dialog open={editingLook} onOpenChange={setEditingLook}>
                                <DialogContent className="sm:max-w-md">
                                    <DialogHeader>
                                        <DialogTitle>{selected.name}</DialogTitle>
                                        <DialogDescription>
                                            Learners browse lessons by topic. The icon and colour mark its lessons.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <TopicLook topic={selected} onSaved={() => setEditingLook(false)} />
                                </DialogContent>
                            </Dialog>

                            <Dialog open={editingSubtopics} onOpenChange={setEditingSubtopics}>
                                <DialogContent className="sm:max-w-md">
                                    <DialogHeader>
                                        <DialogTitle>Subtopics of {selected.name}</DialogTitle>
                                        <DialogDescription>
                                            Learners filter the topic by these and see its lessons grouped under them,
                                            in this order.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <TopicSubtopics
                                        topic={selected}
                                        lessonCount={(subtopic) =>
                                            lessons.filter((lesson) => lesson.subtopic_id === subtopic.id).length
                                        }
                                    />
                                </DialogContent>
                            </Dialog>
                        </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <Segmented
                            label="Status"
                            value={statusFilter}
                            onChange={setStatusFilter}
                            options={tabs.map((tab) => ({
                                value: tab.key,
                                label: (
                                    <>
                                        {tab.label}
                                        <span className="font-normal tabular-nums opacity-60">{tab.count}</span>
                                    </>
                                ),
                            }))}
                        />

                        <InputGroup className="w-56">
                            <InputGroupAddon>
                                <Search className="size-3.5 text-muted-foreground/60" />
                            </InputGroupAddon>
                            <InputGroupInput
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder={selected ? `Search in ${selected.name}` : 'Search lessons'}
                                aria-label="Search lessons"
                                className="text-xs"
                            />
                        </InputGroup>
                    </div>

                    {scoped.length === 0 ? (
                        <Empty className="rounded-[14px] border border-line py-16">
                            <EmptyHeader>
                                <EmptyMedia>
                                    <FolderTree className="size-6 text-muted-foreground/50" />
                                </EmptyMedia>
                                <EmptyDescription>
                                    {selected
                                        ? `No lessons in “${selected.name}” yet.`
                                        : 'No lessons yet. Create the first one to start your library.'}
                                </EmptyDescription>
                            </EmptyHeader>
                            <EmptyContent>
                                <Button size="sm" asChild>
                                    <Link href={newLessonHref}>
                                        <Plus data-icon="inline-start" />
                                        New lesson
                                    </Link>
                                </Button>
                            </EmptyContent>
                        </Empty>
                    ) : (
                        <div className="overflow-hidden rounded-[14px] border border-line">
                            <Table>
                                <TableHeader>
                                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                                        {reorderable && <TableHead className="w-8 px-2" />}
                                        <TableHead className="px-4 text-xs font-semibold text-muted-foreground">
                                            Lesson
                                        </TableHead>
                                        {!selected && (
                                            <TableHead className="px-4 text-xs font-semibold text-muted-foreground">
                                                Topic
                                            </TableHead>
                                        )}
                                        <TableHead className="px-4 text-xs font-semibold text-muted-foreground">
                                            Subtopic
                                        </TableHead>
                                        <TableHead className="px-4 text-xs font-semibold text-muted-foreground">
                                            Level
                                        </TableHead>
                                        <TableHead className="px-4 text-xs font-semibold text-muted-foreground">
                                            Sentences
                                        </TableHead>
                                        <TableHead
                                            className="px-4 text-center text-xs font-semibold text-muted-foreground"
                                            title="Featured in the trending row on the home page"
                                        >
                                            Featured
                                        </TableHead>
                                        <TableHead className="px-4 text-xs font-semibold text-muted-foreground">
                                            Status
                                        </TableHead>
                                        <TableHead className="px-4 text-xs font-semibold text-muted-foreground">
                                            Updated
                                        </TableHead>
                                        <TableHead className="w-10 px-2" />
                                    </TableRow>
                                </TableHeader>
                                {reorderable ? (
                                    <SortableList
                                        items={scoped.map((lesson) => lesson.id)}
                                        url={(id) => `/admin/lessons/${id}`}
                                    >
                                        {(orderedIds) => (
                                            <TableBody>
                                                {orderedIds
                                                    .map((id) => scoped.find((lesson) => lesson.id === id))
                                                    .filter((lesson) => lesson !== undefined)
                                                    .map((lesson) => (
                                                        <SortableRow key={lesson.id} id={lesson.id}>
                                                            {(sortable) => lessonRow(lesson, sortable)}
                                                        </SortableRow>
                                                    ))}
                                            </TableBody>
                                        )}
                                    </SortableList>
                                ) : (
                                    <TableBody>
                                        {visible.map((lesson) => lessonRow(lesson, null))}
                                        {visible.length === 0 && (
                                            <TableRow>
                                                <TableCell
                                                    colSpan={columnCount}
                                                    className="px-4 py-12 text-center text-sm whitespace-normal text-muted-foreground"
                                                >
                                                    No lessons match these filters.
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                )}
                            </Table>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
