import { router } from '@inertiajs/react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type { Lesson, Topic } from '@/types';

export interface Collection {
    id: number;
    name: string;
    description: string | null;
    position: number;
}

/** Row actions have no form to show an error in, so what the server refused goes to a toast. */
export function toastErrors(errors: Record<string, string>) {
    for (const message of Object.values(errors)) {
        toast.error(message);
    }
}

/** Publication and highlight are both switched on with a POST and off with a DELETE to the same URL. */
export function toggle(url: string, on: boolean) {
    const options = { preserveScroll: true, onError: toastErrors };

    if (on) {
        router.post(url, {}, options);
    } else {
        router.delete(url, options);
    }
}

/** Moves a lesson, topic or collection to the zero-based `index` of its list. */
export function reposition(url: string, index: number) {
    router.put(`${url}/position`, { position: index + 1 }, { preserveScroll: true, onError: toastErrors });
}

export function orNull(text: string): string | null {
    return text.trim() === '' ? null : text.trim();
}

/** Every topic with its lessons, both in the order they arrived in. */
export function byTopic<T extends { topic_id: number }>(
    topics: Topic[],
    lessons: T[],
): { topic: Topic; lessons: T[] }[] {
    return topics.map((topic) => ({ topic, lessons: lessons.filter((lesson) => lesson.topic_id === topic.id) }));
}

export function PageHeader({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-1">
                <h1 className="font-display text-[26px] leading-8 font-bold tracking-tight text-ink">{title}</h1>
                {note && <p className="text-sm text-muted-foreground">{note}</p>}
            </div>
            {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
        </div>
    );
}

export function Panel({
    title,
    note,
    className,
    children,
}: {
    title: string;
    note?: string;
    className?: string;
    children: ReactNode;
}) {
    return (
        <section className={cn('flex flex-col gap-4 rounded-[14px] border border-line p-5', className)}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h2 className="font-display text-md font-bold text-ink">{title}</h2>
                {note && <span className="text-sm text-muted-foreground">{note}</span>}
            </div>
            {children}
        </section>
    );
}

export function Field({
    label,
    htmlFor,
    error,
    className,
    children,
}: {
    label: string;
    htmlFor?: string;
    error?: string;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
            <Label htmlFor={htmlFor}>{label}</Label>
            {children}
            <FieldError>{error}</FieldError>
        </div>
    );
}

export function FieldError({ children }: { children?: string }) {
    return children ? <p className="text-sm text-destructive">{children}</p> : null;
}

export function StatusBadge({ status }: { status: Lesson['status'] }) {
    return (
        <span
            className={cn(
                'shrink-0 rounded-[6px] px-2 py-1 text-xs font-bold',
                status === 'published' ? 'bg-good/10 text-good' : 'bg-surface text-muted-foreground',
            )}
        >
            {status === 'published' ? 'Published' : 'Draft'}
        </span>
    );
}

/** Up and down arrows for the row at `index` of `count`; `onMove` receives the index to move it to. */
export function MoveButtons({
    name,
    index,
    count,
    onMove,
}: {
    name: string;
    index: number;
    count: number;
    onMove: (index: number) => void;
}) {
    return (
        <span className="flex shrink-0 gap-0.5">
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={index === 0}
                aria-label={`Move ${name} up`}
                onClick={() => onMove(index - 1)}
            >
                <ArrowUp />
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                disabled={index === count - 1}
                aria-label={`Move ${name} down`}
                onClick={() => onMove(index + 1)}
            >
                <ArrowDown />
            </Button>
        </span>
    );
}

export function DeleteButton({ url, name, description }: { url: string; name: string; description: string }) {
    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Delete ${name}`}>
                    <Trash2 />
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Delete “{name}”?</AlertDialogTitle>
                    <AlertDialogDescription>{description}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                        variant="destructive"
                        onClick={() => router.delete(url, { preserveScroll: true, onError: toastErrors })}
                    >
                        Delete
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
