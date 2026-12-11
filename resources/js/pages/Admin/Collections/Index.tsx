import { Head, Link, router } from '@inertiajs/react';
import { GripVertical, Layers, Plus } from 'lucide-react';

import { type Collection, shortDate } from '@/components/admin';
import { GRIP, SortableList, SortableRow } from '@/components/sortable-list';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia } from '@/components/ui/empty';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

type CollectionRow = Collection & { lessons_count: number; published_count: number; updated_at: string };

export default function Index({ collections }: { collections: CollectionRow[] }) {
    const newCollection = (
        <Button size="sm" asChild>
            <Link href="/admin/collections/create">
                <Plus data-icon="inline-start" />
                New collection
            </Link>
        </Button>
    );

    return (
        <div className="flex flex-col">
            <Head title="Studio · Collections" />

            <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b px-8">
                <h1 className="font-display text-md font-bold tracking-tight text-ink">
                    Collections{' '}
                    <span className="font-sans text-sm font-normal text-muted-foreground">· {collections.length}</span>
                </h1>
                {newCollection}
            </header>

            <div className="flex flex-col gap-4 px-8 py-6">
                <p className="text-xs text-muted-foreground">
                    Collections group lessons for learners, in the order shown here — drag a row to reorder. A
                    collection only appears once it contains at least one live lesson.
                </p>

                {collections.length === 0 ? (
                    <Empty className="rounded-[14px] border border-line py-16">
                        <EmptyHeader>
                            <EmptyMedia>
                                <Layers className="size-6 text-muted-foreground/50" />
                            </EmptyMedia>
                            <EmptyDescription>No collections yet. Create one to curate lessons.</EmptyDescription>
                        </EmptyHeader>
                        <EmptyContent>{newCollection}</EmptyContent>
                    </Empty>
                ) : (
                    <div className="overflow-hidden rounded-[14px] border border-line">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/40 hover:bg-muted/40">
                                    <TableHead className="w-8 px-2" />
                                    <TableHead className="px-4 text-xs font-semibold text-muted-foreground">
                                        Collection
                                    </TableHead>
                                    <TableHead className="px-4 text-xs font-semibold text-muted-foreground">
                                        Lessons
                                    </TableHead>
                                    <TableHead className="px-4 text-xs font-semibold text-muted-foreground">
                                        Visible to learners
                                    </TableHead>
                                    <TableHead className="px-4 text-xs font-semibold text-muted-foreground">
                                        Updated
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <SortableList
                                items={collections.map((collection) => collection.id)}
                                url={(id) => `/admin/collections/${id}`}
                            >
                                {(orderedIds) => (
                                    <TableBody>
                                        {orderedIds
                                            .map((id) => collections.find((collection) => collection.id === id))
                                            .filter((collection) => collection !== undefined)
                                            .map((collection) => {
                                                const url = `/admin/collections/${collection.id}/edit`;
                                                const drafts = collection.lessons_count - collection.published_count;

                                                return (
                                                    <SortableRow key={collection.id} id={collection.id}>
                                                        {({ ref, style, handleProps, isDragging }) => (
                                                            <TableRow
                                                                ref={ref}
                                                                style={style}
                                                                onClick={() => router.visit(url)}
                                                                className={cn(
                                                                    'group cursor-pointer',
                                                                    isDragging &&
                                                                        'relative z-10 bg-background shadow-lg',
                                                                )}
                                                            >
                                                                <TableCell
                                                                    className="px-2 py-3"
                                                                    onClick={(event) => event.stopPropagation()}
                                                                >
                                                                    <button
                                                                        type="button"
                                                                        {...handleProps}
                                                                        aria-label={`Drag to reorder ${collection.name}`}
                                                                        title="Drag to change the order learners see"
                                                                        className={GRIP}
                                                                    >
                                                                        <GripVertical className="size-3.5" />
                                                                    </button>
                                                                </TableCell>
                                                                <TableCell className="max-w-96 px-4 py-3">
                                                                    <div className="flex flex-col gap-0.5">
                                                                        <Link
                                                                            href={url}
                                                                            onClick={(event) => event.stopPropagation()}
                                                                            className="truncate text-base font-semibold text-ink"
                                                                        >
                                                                            {collection.name}
                                                                        </Link>
                                                                        {collection.description && (
                                                                            <span className="truncate text-xs text-muted-foreground">
                                                                                {collection.description}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell className="px-4 py-3 text-xs text-muted-foreground tabular-nums">
                                                                    {collection.published_count} live
                                                                    {drafts > 0 && (
                                                                        <span className="text-muted-foreground/60">
                                                                            {' '}
                                                                            · {drafts} draft
                                                                        </span>
                                                                    )}
                                                                </TableCell>
                                                                <TableCell className="px-4 py-3">
                                                                    {collection.published_count > 0 ? (
                                                                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-good">
                                                                            <span className="size-1.5 rounded-full bg-good" />
                                                                            Showing
                                                                        </span>
                                                                    ) : (
                                                                        <span className="text-xs text-muted-foreground">
                                                                            Hidden — no live lessons
                                                                        </span>
                                                                    )}
                                                                </TableCell>
                                                                <TableCell className="px-4 py-3 text-xs text-muted-foreground tabular-nums">
                                                                    {shortDate(collection.updated_at)}
                                                                </TableCell>
                                                            </TableRow>
                                                        )}
                                                    </SortableRow>
                                                );
                                            })}
                                    </TableBody>
                                )}
                            </SortableList>
                        </Table>
                    </div>
                )}
            </div>
        </div>
    );
}
