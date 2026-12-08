import { useForm } from '@inertiajs/react';
import { Pencil, Plus } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';

import { DeleteButton, Field, MoveButtons, PageHeader, orNull, reposition } from '@/components/admin';
import { IconTile, TOPIC_ICONS } from '@/components/catalog';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { plural } from '@/lib/format';
import type { Tint, Topic } from '@/types';

const TINTS: Tint[] = ['blue', 'green', 'pink', 'gray'];

const CHOSEN = 'data-[state=on]:border-ink data-[state=on]:ring-1 data-[state=on]:ring-ink';

function TopicForm({ topic, onSaved }: { topic: Topic | null; onSaved: () => void }) {
    const form = useForm({
        name: topic?.name ?? '',
        description: topic?.description ?? '',
        icon: topic?.icon ?? 'book',
        tint: topic?.tint ?? 'blue',
    });
    const { errors } = form;

    function submit(event: FormEvent) {
        event.preventDefault();
        form.transform((data) => ({ ...data, description: orNull(data.description) }));

        const options = { preserveScroll: true, onSuccess: onSaved };
        if (topic) {
            form.put(`/admin/topics/${topic.id}`, options);
        } else {
            form.post('/admin/topics', options);
        }
    }

    return (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
            <div className="flex items-center gap-3">
                <IconTile icon={form.data.icon} tint={form.data.tint} />
                <Field label="Name" htmlFor="topic-name" error={errors.name} className="grow">
                    <Input
                        id="topic-name"
                        value={form.data.name}
                        aria-invalid={errors.name !== undefined}
                        onChange={(event) => form.setData('name', event.target.value)}
                    />
                </Field>
            </div>
            <Field label="Description" htmlFor="topic-description" error={errors.description}>
                <Textarea
                    id="topic-description"
                    value={form.data.description}
                    aria-invalid={errors.description !== undefined}
                    onChange={(event) => form.setData('description', event.target.value)}
                />
            </Field>
            <Field label="Icon" error={errors.icon}>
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
                        <ToggleGroupItem key={name} value={name} aria-label={name} title={name} className={CHOSEN}>
                            <Icon />
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
            </Field>
            <Field label="Colour" error={errors.tint}>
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
                        <ToggleGroupItem key={tint} value={tint} className={`${CHOSEN} capitalize`}>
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
                    {topic ? 'Save topic' : 'Create topic'}
                </Button>
            </DialogFooter>
        </form>
    );
}

/** `children` is the button that opens the dialog. The form inside starts afresh every time it opens. */
function TopicDialog({ topic, children }: { topic: Topic | null; children: ReactNode }) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{topic ? `Edit ${topic.name}` : 'New topic'}</DialogTitle>
                    <DialogDescription>
                        Learners browse lessons by topic. The icon and colour mark its lessons and collections.
                    </DialogDescription>
                </DialogHeader>
                <TopicForm topic={topic} onSaved={() => setOpen(false)} />
            </DialogContent>
        </Dialog>
    );
}

export default function Index({ admin_topics: topics }: { admin_topics: Topic[] }) {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader title="Topics" note="Listed in the order learners see them.">
                <TopicDialog topic={null}>
                    <Button type="button">
                        <Plus />
                        New topic
                    </Button>
                </TopicDialog>
            </PageHeader>

            {topics.length === 0 ? (
                <p className="rounded-[14px] border border-dashed border-line px-4 py-5 text-sm text-muted-foreground">
                    No topics yet. A lesson needs one, so start here.
                </p>
            ) : (
                <ul className="flex flex-col rounded-[14px] border border-line">
                    {topics.map((topic, index) => (
                        <li key={topic.id} className="flex items-center gap-4 border-b border-line p-4 last:border-b-0">
                            <IconTile icon={topic.icon} tint={topic.tint} />
                            <div className="flex min-w-0 grow flex-col gap-0.5">
                                <span className="text-base font-semibold text-ink">{topic.name}</span>
                                {topic.description && (
                                    <span className="truncate text-sm text-muted-foreground">{topic.description}</span>
                                )}
                            </div>
                            <span className="hidden shrink-0 text-sm text-muted-foreground sm:block">
                                {plural(topic.lessons_count, 'lesson')}
                            </span>
                            <div className="flex shrink-0 items-center gap-1">
                                <MoveButtons
                                    name={topic.name}
                                    index={index}
                                    count={topics.length}
                                    onMove={(to) => reposition(`/admin/topics/${topic.id}`, to)}
                                />
                                <TopicDialog topic={topic}>
                                    <Button type="button" variant="outline" size="sm">
                                        <Pencil />
                                        Edit
                                    </Button>
                                </TopicDialog>
                                <DeleteButton
                                    url={`/admin/topics/${topic.id}`}
                                    name={topic.name}
                                    description="A topic can only be deleted once it has no lessons. Move or delete its lessons first."
                                />
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
