import {
    DndContext,
    type DragEndEvent,
    KeyboardSensor,
    PointerSensor,
    closestCenter,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
    SortableContext,
    arrayMove,
    sortableKeyboardCoordinates,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { router } from '@inertiajs/react';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { useState } from 'react';

import { toastErrors } from '@/components/admin';

/**
 * Drag-to-reorder for a vertical list. Dropping a row sends its new place to `url(id)/position`; the dropped order is
 * shown until the server's answer replaces the props.
 */
export function SortableList({
    items,
    url,
    children,
}: {
    items: number[];
    url: (id: number) => string;
    children: (orderedIds: number[]) => ReactNode;
}) {
    const [dropped, setDropped] = useState<number[] | null>(null);
    const ids = dropped ?? items;

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
    );

    function drop({ active, over }: DragEndEvent) {
        if (!over || active.id === over.id) {
            return;
        }

        const to = ids.indexOf(Number(over.id));
        setDropped(arrayMove(ids, ids.indexOf(Number(active.id)), to));
        router.put(
            `${url(Number(active.id))}/position`,
            { position: to + 1 },
            { preserveScroll: true, onError: toastErrors, onFinish: () => setDropped(null) },
        );
    }

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis, restrictToParentElement]}
            onDragEnd={drop}
            // The screen-reader announcements are <div>s, which a table body can't hold.
            accessibility={{ container: typeof document === 'undefined' ? undefined : document.body }}
        >
            <SortableContext items={ids} strategy={verticalListSortingStrategy}>
                {children(ids)}
            </SortableContext>
        </DndContext>
    );
}

export type SortableRowState = {
    ref: (node: HTMLElement | null) => void;
    style: CSSProperties;
    handleProps: HTMLAttributes<HTMLElement>;
    isDragging: boolean;
};

/** Gives one row of a `SortableList` its drag state. Spread `handleProps` on the row's grip. */
export function SortableRow({ id, children }: { id: number; children: (row: SortableRowState) => ReactNode }) {
    const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id });

    return children({
        ref: setNodeRef,
        style: { transform: CSS.Translate.toString(transform), transition },
        handleProps: { ...attributes, ...listeners },
        isDragging,
    });
}

export const GRIP =
    'flex size-6 cursor-grab touch-none items-center justify-center rounded text-muted-foreground/50 opacity-0 transition-opacity group-hover:opacity-100 hover:text-foreground focus-visible:opacity-100 active:cursor-grabbing';
