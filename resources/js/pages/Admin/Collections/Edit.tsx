import { Link, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import type { FormEvent } from 'react';

import {
    type Collection,
    Field,
    FieldError,
    PageHeader,
    Panel,
    StatusBadge,
    byTopic,
    orNull,
} from '@/components/admin';
import { LevelBadge } from '@/components/catalog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { plural } from '@/lib/format';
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
    const { errors } = form;
    const chosen = new Set(form.data.lesson_ids);

    function choose(lesson: Lesson, on: boolean) {
        form.setData((data) => ({
            ...data,
            lesson_ids: on
                ? [...data.lesson_ids.filter((id) => id !== lesson.id), lesson.id]
                : data.lesson_ids.filter((id) => id !== lesson.id),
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

    return (
        <div className="flex max-w-3xl flex-col gap-6">
            <Link
                href="/admin/collections"
                className="flex items-center gap-2 self-start text-sm font-semibold text-muted-foreground hover:text-ink"
            >
                <ArrowLeft className="size-4" />
                All collections
            </Link>

            <PageHeader title={collection ? collection.name : 'New collection'} />

            <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
                <Panel title="Details">
                    <Field label="Name" htmlFor="name" error={errors.name}>
                        <Input
                            id="name"
                            value={form.data.name}
                            aria-invalid={errors.name !== undefined}
                            onChange={(event) => form.setData('name', event.target.value)}
                        />
                    </Field>
                    <Field label="Description" htmlFor="description" error={errors.description}>
                        <Textarea
                            id="description"
                            value={form.data.description}
                            aria-invalid={errors.description !== undefined}
                            onChange={(event) => form.setData('description', event.target.value)}
                        />
                    </Field>
                </Panel>

                <Panel title="Lessons" note={`${chosen.size} of ${plural(lessons.length, 'lesson')} chosen`}>
                    <FieldError>{errors.lesson_ids}</FieldError>
                    {lessons.length === 0 && (
                        <p className="text-sm text-muted-foreground">There are no lessons to choose from yet.</p>
                    )}
                    {byTopic(topics, lessons)
                        .filter((group) => group.lessons.length > 0)
                        .map(({ topic, lessons: choices }) => (
                            <fieldset key={topic.id} className="flex flex-col">
                                <legend className="pb-1 text-xs font-bold tracking-wide text-muted-foreground uppercase">
                                    {topic.name}
                                </legend>
                                {choices.map((lesson) => (
                                    <label
                                        key={lesson.id}
                                        className="flex items-center gap-3 border-b border-line py-2.5 last:border-b-0"
                                    >
                                        <Checkbox
                                            checked={chosen.has(lesson.id)}
                                            onCheckedChange={(checked) => choose(lesson, checked === true)}
                                        />
                                        <span className="min-w-0 grow truncate text-base text-ink">{lesson.title}</span>
                                        {lesson.status === 'draft' && <StatusBadge status={lesson.status} />}
                                        <LevelBadge>{lesson.difficulty}</LevelBadge>
                                    </label>
                                ))}
                            </fieldset>
                        ))}
                </Panel>

                <div className="flex items-center gap-4">
                    <Button type="submit" size="lg" className="px-5" disabled={form.processing}>
                        {collection ? 'Save collection' : 'Create collection'}
                    </Button>
                    <Button variant="ghost" size="lg" asChild>
                        <Link href="/admin/collections">Cancel</Link>
                    </Button>
                </div>
            </form>
        </div>
    );
}
