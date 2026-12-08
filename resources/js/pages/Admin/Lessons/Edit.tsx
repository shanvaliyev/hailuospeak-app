import { Form, Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';

import {
    Field,
    FieldError,
    MoveButtons,
    PageHeader,
    Panel,
    StatusBadge,
    orNull,
    toastErrors,
    toggle,
} from '@/components/admin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { DIFFICULTIES, plural } from '@/lib/format';
import type { Difficulty, Lesson, Sentence } from '@/types';

interface Props {
    lesson: Lesson | null;
    sentences: Sentence[];
    has_audio?: boolean;
    attempts_count?: number;
}

/** A sentence as the form holds it: every input is text until it is sent. */
type SentenceDraft = {
    key: string;
    id: number | null;
    english_text: string;
    chinese_text: string;
    speaker_name: string;
    featured_words: string;
    start_seconds: string;
    end_seconds: string;
};

type LessonDraft = {
    title: string;
    chinese_title: string;
    description: string;
    topic_id: string;
    difficulty: Difficulty;
    duration_minutes: string;
    training_focus: string;
    sentences: SentenceDraft[];
};

type Errors = Partial<Record<string, string>>;

function words(text: string): string[] {
    return text
        .split(/[,，]/)
        .map((word) => word.trim())
        .filter((word) => word !== '');
}

function numberOrNull(text: string): number | null {
    return text.trim() === '' ? null : Number(text);
}

/** The error for a field, or for the first item of a list typed into one input (`training_focus.2`). */
function errorAt(errors: Errors, path: string): string | undefined {
    const key = Object.keys(errors).find((other) => other === path || other.startsWith(`${path}.`));

    return key === undefined ? undefined : errors[key];
}

function draft(lesson: Lesson | null, sentences: Sentence[]): LessonDraft {
    return {
        title: lesson?.title ?? '',
        chinese_title: lesson?.chinese_title ?? '',
        description: lesson?.description ?? '',
        topic_id: lesson ? String(lesson.topic_id) : '',
        difficulty: lesson?.difficulty ?? 'a2',
        duration_minutes: lesson?.duration_minutes?.toString() ?? '',
        training_focus: lesson?.training_focus.join(', ') ?? '',
        sentences: sentences.map((sentence) => ({
            key: `saved-${sentence.id}`,
            id: sentence.id,
            english_text: sentence.english_text,
            chinese_text: sentence.chinese_text ?? '',
            speaker_name: sentence.speaker_name ?? '',
            featured_words: sentence.featured_words.join(', '),
            start_seconds: sentence.start_seconds?.toString() ?? '',
            end_seconds: sentence.end_seconds?.toString() ?? '',
        })),
    };
}

function payload(data: LessonDraft) {
    return {
        title: data.title,
        chinese_title: orNull(data.chinese_title),
        description: orNull(data.description),
        topic_id: numberOrNull(data.topic_id),
        difficulty: data.difficulty,
        duration_minutes: numberOrNull(data.duration_minutes),
        training_focus: words(data.training_focus),
        sentences: data.sentences.map((sentence) => ({
            id: sentence.id ?? undefined,
            english_text: sentence.english_text,
            chinese_text: orNull(sentence.chinese_text),
            speaker_name: orNull(sentence.speaker_name),
            featured_words: words(sentence.featured_words),
            start_seconds: numberOrNull(sentence.start_seconds),
            end_seconds: numberOrNull(sentence.end_seconds),
        })),
    };
}

function SentenceFields({
    sentence,
    index,
    count,
    errors,
    onChange,
    onMove,
    onRemove,
}: {
    sentence: SentenceDraft;
    index: number;
    count: number;
    errors: Errors;
    onChange: (changes: Partial<SentenceDraft>) => void;
    onMove: (index: number) => void;
    onRemove: () => void;
}) {
    const id = (field: string) => `${sentence.key}-${field}`;
    const error = (field: string) => errorAt(errors, `sentences.${index}.${field}`);

    return (
        <li className="flex flex-col gap-3 rounded-[12px] border border-line p-4">
            <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-bold text-ink">
                    Sentence {index + 1}
                    {sentence.id === null && <span className="font-normal text-muted-foreground"> · new</span>}
                </span>
                <span className="flex items-center gap-0.5">
                    <MoveButtons name={`sentence ${index + 1}`} index={index} count={count} onMove={onMove} />
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Remove sentence ${index + 1}`}
                        onClick={onRemove}
                    >
                        <Trash2 />
                    </Button>
                </span>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
                <Field label="English" htmlFor={id('english')} error={error('english_text')}>
                    <Textarea
                        id={id('english')}
                        value={sentence.english_text}
                        aria-invalid={error('english_text') !== undefined}
                        onChange={(event) => onChange({ english_text: event.target.value })}
                    />
                </Field>
                <Field label="Chinese" htmlFor={id('chinese')} error={error('chinese_text')}>
                    <Textarea
                        id={id('chinese')}
                        lang="zh"
                        value={sentence.chinese_text}
                        aria-invalid={error('chinese_text') !== undefined}
                        onChange={(event) => onChange({ chinese_text: event.target.value })}
                    />
                </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-[1fr_2fr_96px_96px]">
                <Field label="Speaker" htmlFor={id('speaker')} error={error('speaker_name')}>
                    <Input
                        id={id('speaker')}
                        value={sentence.speaker_name}
                        aria-invalid={error('speaker_name') !== undefined}
                        onChange={(event) => onChange({ speaker_name: event.target.value })}
                    />
                </Field>
                <Field label="Featured words" htmlFor={id('words')} error={error('featured_words')}>
                    <Input
                        id={id('words')}
                        value={sentence.featured_words}
                        placeholder="Separate with commas"
                        aria-invalid={error('featured_words') !== undefined}
                        onChange={(event) => onChange({ featured_words: event.target.value })}
                    />
                </Field>
                <Field label="Starts (s)" htmlFor={id('start')} error={error('start_seconds')}>
                    <Input
                        id={id('start')}
                        type="number"
                        min={0}
                        step="any"
                        value={sentence.start_seconds}
                        aria-invalid={error('start_seconds') !== undefined}
                        onChange={(event) => onChange({ start_seconds: event.target.value })}
                    />
                </Field>
                <Field label="Ends (s)" htmlFor={id('end')} error={error('end_seconds')}>
                    <Input
                        id={id('end')}
                        type="number"
                        min={0}
                        step="any"
                        value={sentence.end_seconds}
                        aria-invalid={error('end_seconds') !== undefined}
                        onChange={(event) => onChange({ end_seconds: event.target.value })}
                    />
                </Field>
            </div>
        </li>
    );
}

/** The browser's own player only shows whole seconds, so the exact position is written out for sentence timings. */
function AudioPlayer({ src }: { src: string }) {
    const [seconds, setSeconds] = useState(0);

    return (
        <div className="flex flex-col gap-2">
            <audio
                controls
                preload="metadata"
                src={src}
                className="w-full"
                onTimeUpdate={(event) => setSeconds(event.currentTarget.currentTime)}
            />
            <p className="text-sm text-muted-foreground">
                Position: <span className="font-semibold text-ink tabular-nums">{seconds.toFixed(1)} s</span>
            </p>
        </div>
    );
}

function AudioPanel({ lesson, hasAudio }: { lesson: Lesson; hasAudio: boolean }) {
    const url = `/admin/lessons/${lesson.id}/audio`;
    // A replacement is served from the same URL, so the player is given a new one to make it load the new file.
    const [version, setVersion] = useState(0);

    return (
        <Panel title="Lesson audio">
            {hasAudio ? (
                <AudioPlayer key={version} src={`/lessons/${lesson.id}/audio?v=${version}`} />
            ) : (
                <p className="text-sm text-muted-foreground">
                    No audio yet. Learners shadow the native speaker's recording, so upload one before publishing.
                </p>
            )}
            <Form
                action={url}
                method="post"
                options={{ preserveScroll: true }}
                resetOnSuccess
                onSuccess={() => setVersion((version) => version + 1)}
                className="flex flex-col gap-2"
            >
                {({ errors, processing, progress }) => (
                    <>
                        <Field
                            label={hasAudio ? 'Replace the recording' : 'Upload a recording'}
                            htmlFor="audio"
                            error={errors.audio}
                        >
                            <Input
                                id="audio"
                                name="audio"
                                type="file"
                                accept="audio/*,video/mp4,video/webm"
                                required
                                aria-invalid={errors.audio !== undefined}
                            />
                        </Field>
                        <p className="text-xs text-muted-foreground">Audio, MP4 or WebM, up to 50 MB.</p>
                        <Button type="submit" variant="outline" disabled={processing} className="self-start">
                            {processing ? `Uploading… ${progress?.percentage ?? 0}%` : 'Upload'}
                        </Button>
                    </>
                )}
            </Form>
            {hasAudio && (
                <Button
                    type="button"
                    variant="destructive"
                    className="self-start"
                    onClick={() => router.delete(url, { preserveScroll: true, onError: toastErrors })}
                >
                    Remove audio
                </Button>
            )}
        </Panel>
    );
}

export default function Edit({ lesson, sentences, has_audio = false, attempts_count = 0 }: Props) {
    const { topics } = usePage().props;
    const form = useForm<LessonDraft>(() => draft(lesson, sentences));
    const added = useRef(0);
    const errors: Errors = form.errors;
    const published = lesson?.status === 'published';

    function setSentences(change: (sentences: SentenceDraft[]) => SentenceDraft[]) {
        form.setData((data) => ({ ...data, sentences: change(data.sentences) }));
    }

    function addSentence() {
        added.current += 1;
        const key = `new-${added.current}`;

        setSentences((list) => [
            ...list,
            {
                key,
                id: null,
                english_text: '',
                chinese_text: '',
                speaker_name: list.at(-1)?.speaker_name ?? '',
                featured_words: '',
                start_seconds: list.at(-1)?.end_seconds ?? '',
                end_seconds: '',
            },
        ]);
    }

    function moveSentence(from: number, to: number) {
        // Errors are keyed by a sentence's place in the list, which they no longer match once it changes.
        form.clearErrors();
        setSentences((list) => {
            const next = [...list];
            next.splice(to, 0, ...next.splice(from, 1));

            return next;
        });
    }

    function removeSentence(index: number) {
        form.clearErrors();
        setSentences((list) => list.filter((_, other) => other !== index));
    }

    function submit(event: FormEvent) {
        event.preventDefault();
        form.transform(payload);

        // A saved lesson comes back with ids for its new sentences. Unless the server refused the form, it starts
        // over from those props, or saving twice would send the new sentences without ids and create them again.
        const options = { preserveScroll: true, preserveState: 'errors' as const };
        if (lesson) {
            form.put(`/admin/lessons/${lesson.id}`, options);
        } else {
            form.post('/admin/lessons', options);
        }
    }

    return (
        <div className="flex flex-col gap-6">
            <Link
                href="/admin/lessons"
                className="flex items-center gap-2 self-start text-sm font-semibold text-muted-foreground hover:text-ink"
            >
                <ArrowLeft className="size-4" />
                All lessons
            </Link>

            <PageHeader
                title={lesson ? lesson.title : 'New lesson'}
                note={
                    lesson
                        ? `Practised ${plural(attempts_count, 'time')}`
                        : 'A new lesson is saved as a draft. Add its audio and publish it from the next screen.'
                }
            >
                {lesson && (
                    <>
                        <StatusBadge status={lesson.status} />
                        <Button variant="outline" asChild>
                            <Link href={`/lessons/${lesson.id}`}>
                                <ExternalLink />
                                Open as a learner
                            </Link>
                        </Button>
                        <Button
                            type="button"
                            variant={published ? 'outline' : 'default'}
                            onClick={() => toggle(`/admin/lessons/${lesson.id}/publication`, !published)}
                        >
                            {published ? 'Unpublish' : 'Publish'}
                        </Button>
                    </>
                )}
            </PageHeader>

            <div className={lesson ? 'grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]' : 'max-w-3xl'}>
                <form onSubmit={submit} className="flex min-w-0 flex-col gap-6" noValidate>
                    <Panel title="Details">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Title" htmlFor="title" error={errors.title}>
                                <Input
                                    id="title"
                                    value={form.data.title}
                                    aria-invalid={errors.title !== undefined}
                                    onChange={(event) => form.setData('title', event.target.value)}
                                />
                            </Field>
                            <Field label="Chinese title" htmlFor="chinese_title" error={errors.chinese_title}>
                                <Input
                                    id="chinese_title"
                                    lang="zh"
                                    value={form.data.chinese_title}
                                    aria-invalid={errors.chinese_title !== undefined}
                                    onChange={(event) => form.setData('chinese_title', event.target.value)}
                                />
                            </Field>
                            <Field
                                label="Description"
                                htmlFor="description"
                                error={errors.description}
                                className="sm:col-span-2"
                            >
                                <Textarea
                                    id="description"
                                    value={form.data.description}
                                    aria-invalid={errors.description !== undefined}
                                    onChange={(event) => form.setData('description', event.target.value)}
                                />
                            </Field>
                            <Field label="Topic" htmlFor="topic_id" error={errors.topic_id}>
                                <Select
                                    value={form.data.topic_id}
                                    onValueChange={(topic) => form.setData('topic_id', topic)}
                                >
                                    <SelectTrigger
                                        id="topic_id"
                                        className="w-full"
                                        aria-invalid={errors.topic_id !== undefined}
                                    >
                                        <SelectValue placeholder="Choose a topic" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {topics.map((topic) => (
                                            <SelectItem key={topic.id} value={String(topic.id)}>
                                                {topic.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </Field>
                            <div className="grid grid-cols-2 gap-4">
                                <Field label="Level" htmlFor="difficulty" error={errors.difficulty}>
                                    <Select
                                        value={form.data.difficulty}
                                        onValueChange={(level) => form.setData('difficulty', level as Difficulty)}
                                    >
                                        <SelectTrigger
                                            id="difficulty"
                                            className="w-full"
                                            aria-invalid={errors.difficulty !== undefined}
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {DIFFICULTIES.map((level) => (
                                                <SelectItem key={level} value={level}>
                                                    {level.toUpperCase()}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </Field>
                                <Field label="Minutes" htmlFor="duration_minutes" error={errors.duration_minutes}>
                                    <Input
                                        id="duration_minutes"
                                        type="number"
                                        min={1}
                                        max={120}
                                        step={1}
                                        value={form.data.duration_minutes}
                                        aria-invalid={errors.duration_minutes !== undefined}
                                        onChange={(event) => form.setData('duration_minutes', event.target.value)}
                                    />
                                </Field>
                            </div>
                            <Field
                                label="Training focus"
                                htmlFor="training_focus"
                                error={errorAt(errors, 'training_focus')}
                                className="sm:col-span-2"
                            >
                                <Input
                                    id="training_focus"
                                    value={form.data.training_focus}
                                    placeholder="Linking, Word stress, Intonation"
                                    aria-invalid={errorAt(errors, 'training_focus') !== undefined}
                                    onChange={(event) => form.setData('training_focus', event.target.value)}
                                />
                            </Field>
                        </div>
                    </Panel>

                    <Panel
                        title="Sentences"
                        note={
                            attempts_count > 0
                                ? 'Learners have practised this lesson: a sentence they recorded can be edited, not removed.'
                                : plural(form.data.sentences.length, 'sentence')
                        }
                    >
                        <FieldError>{errors.sentences}</FieldError>
                        {form.data.sentences.length > 0 && (
                            <ol className="flex flex-col gap-3">
                                {form.data.sentences.map((sentence, index) => (
                                    <SentenceFields
                                        key={sentence.key}
                                        sentence={sentence}
                                        index={index}
                                        count={form.data.sentences.length}
                                        errors={errors}
                                        onChange={(changes) =>
                                            setSentences((list) =>
                                                list.map((other) =>
                                                    other.key === sentence.key ? { ...other, ...changes } : other,
                                                ),
                                            )
                                        }
                                        onMove={(to) => moveSentence(index, to)}
                                        onRemove={() => removeSentence(index)}
                                    />
                                ))}
                            </ol>
                        )}
                        <Button type="button" variant="outline" className="self-start" onClick={addSentence}>
                            <Plus />
                            Add sentence
                        </Button>
                    </Panel>

                    <div className="sticky bottom-0 -mx-1 flex items-center gap-4 border-t border-line bg-white px-1 py-3">
                        <Button type="submit" size="lg" className="px-5" disabled={form.processing}>
                            {lesson ? 'Save lesson' : 'Create lesson'}
                        </Button>
                        {form.hasErrors ? (
                            <span className="text-sm text-destructive">Not saved. Check the marked fields.</span>
                        ) : (
                            form.isDirty && <span className="text-sm text-muted-foreground">Unsaved changes</span>
                        )}
                    </div>
                </form>

                {lesson && (
                    <aside className="lg:sticky lg:top-6">
                        <AudioPanel lesson={lesson} hasAudio={has_audio} />
                    </aside>
                )}
            </div>
        </div>
    );
}
