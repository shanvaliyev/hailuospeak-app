import { router } from '@inertiajs/react';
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
} from '@/components/ui/alert-dialog';
import { TopicIcon } from '@/components/catalog';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type { Lesson, Topic } from '@/types';

export interface Collection {
    id: number;
    name: string;
    description: string | null;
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

export function orNull(text: string): string | null {
    return text.trim() === '' ? null : text.trim();
}

/** `Dec 11`, in the admin's own time zone. */
export function shortDate(timestamp: string): string {
    return new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
    return (
        <div role="group" className="flex w-full flex-col gap-1.5">
            <Label className="w-fit text-xs leading-snug text-muted-foreground">{label}</Label>
            {children}
            {error && (
                <p role="alert" className="text-xs text-destructive">
                    {error}
                </p>
            )}
        </div>
    );
}

export function StatusBadge({ status }: { status: Lesson['status'] }) {
    return (
        <span
            className={cn(
                'shrink-0 rounded-[6px] px-2 py-1 text-xs font-bold',
                status === 'published' ? 'bg-good/10 text-good' : 'bg-surface text-muted-foreground',
            )}
        >
            {status === 'published' ? 'Live' : 'Draft'}
        </span>
    );
}

export type Confirmation = {
    title: string;
    description: string;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm: () => void;
};

/** One dialog per page, opened by state, so a confirmation asked from a menu item outlives the menu closing. */
export function ConfirmDialog({ confirmation, onClose }: { confirmation: Confirmation | null; onClose: () => void }) {
    return (
        <AlertDialog open={confirmation !== null} onOpenChange={(open) => !open && onClose()}>
            {confirmation && (
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{confirmation.title}</AlertDialogTitle>
                        <AlertDialogDescription>{confirmation.description}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            variant={confirmation.destructive ? 'destructive' : 'default'}
                            onClick={() => {
                                confirmation.onConfirm();
                                onClose();
                            }}
                        >
                            {confirmation.confirmLabel}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            )}
        </AlertDialog>
    );
}

/** A topic's icon in its colour, as learners see it beside the topic's lessons. */
export function TopicMark({ topic, className }: { topic: Pick<Topic, 'icon' | 'tint'>; className?: string }) {
    return (
        <TopicIcon
            icon={topic.icon}
            className={cn(`tint-${topic.tint} size-3.5 shrink-0 text-(--tint-ink)`, className)}
        />
    );
}
