import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, ClipboardPaste, Play, Plus, Trash2 } from 'lucide-react';
import { type ClipboardEvent, type FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import { type Collection, ConfirmDialog, type Confirmation, Field, StatusBadge, toastErrors } from '@/components/admin';
import {
    AudioBand,
    type TimeRange,
    type TimingNotice,
    detectSpokenRanges,
    formatClock,
    parseSeconds,
} from '@/components/lesson-audio';
import { Segmented } from '@/components/segmented';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Kbd } from '@/components/ui/kbd';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { DIFFICULTIES } from '@/lib/format';
import { type PastedSentence, sentencesFromPaste } from '@/lib/transcript';
import { cn } from '@/lib/utils';
import type { Difficulty, Lesson, Sentence } from '@/types';

interface Props {
    lesson: Lesson | null;
    sentences: Sentence[];
    collection_ids: number[];
    collections: Collection[];
    has_audio?: boolean;
    attempts_count?: number;
}

type Status = Lesson['status'];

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
    topic_name: string;
    subtopic_name: string;
    difficulty: Difficulty;
    duration_minutes: string;
    tags: string;
    highlighted: boolean;
    status: Status;
    collection_ids: number[];
    audio: File | null;
    sentences: SentenceDraft[];
};

type Errors = Partial<Record<string, string>>;

type PasteMode = 'append' | 'replace';

function newSentence(times?: TimeRange): SentenceDraft {
    return {
        key: crypto.randomUUID(),
        id: null,
        english_text: '',
        chinese_text: '',
        speaker_name: '',
        featured_words: '',
        start_seconds: times?.start.toFixed(3) ?? '',
        end_seconds: times?.end.toFixed(3) ?? '',
    };
}

function pastedSentence(pasted: PastedSentence): SentenceDraft {
    return { ...newSentence(), ...pastedText(pasted) };
}

function pastedText(pasted: PastedSentence) {
    return {
        english_text: pasted.english,
        chinese_text: pasted.chinese,
        featured_words: pasted.featuredWords.join(', '),
    };
}

/** A row Auto-time made, or one nobody has typed in yet: it has no words to lose. */
function hasBlankTranscript(sentence: SentenceDraft): boolean {
    return (
        sentence.english_text.trim() === '' &&
        sentence.chinese_text.trim() === '' &&
        sentence.featured_words.trim() === ''
    );
}

/** Pasted text goes into the rows already there, keeping their timings, when it has a row for each of them. */
function keepsRows(sentences: SentenceDraft[], pasted: PastedSentence[]): boolean {
    return sentences.every(hasBlankTranscript) || sentences.length === pasted.length;
}

function fillOrReplace(sentences: SentenceDraft[], pasted: PastedSentence[]): SentenceDraft[] {
    if (!keepsRows(sentences, pasted)) {
        return pasted.map(pastedSentence);
    }

    return [
        ...sentences.map((sentence, index) =>
            pasted[index] ? { ...sentence, ...pastedText(pasted[index]) } : sentence,
        ),
        ...pasted.slice(sentences.length).map(pastedSentence),
    ];
}

function words(text: string): string[] {
    return text
        .split(/[,，]/)
        .map((word) => word.trim())
        .filter((word) => word !== '');
}

/** The error for a field, or for the first item of a list typed into one input (`tags.2`). */
function errorAt(errors: Errors, path: string): string | undefined {
    const key = Object.keys(errors).find((other) => other === path || other.startsWith(`${path}.`));

    return key === undefined ? undefined : errors[key];
}

function draft(
    lesson: Props['lesson'],
    sentences: Sentence[],
    collectionIds: number[],
    topicName: string,
    subtopicName: string,
): LessonDraft {
    return {
        title: lesson?.title ?? '',
        chinese_title: lesson?.chinese_title ?? '',
        description: lesson?.description ?? '',
        topic_name: topicName,
        subtopic_name: subtopicName,
        difficulty: lesson?.difficulty ?? 'a2',
        duration_minutes: lesson?.duration_minutes?.toString() ?? '',
        tags: lesson?.tags.join(', ') ?? '',
        highlighted: lesson?.highlighted ?? false,
        status: lesson?.status ?? 'draft',
        collection_ids: collectionIds,
        audio: null,
        sentences: lesson
            ? sentences.map((sentence) => ({
                  key: `saved-${sentence.id}`,
                  id: sentence.id,
                  english_text: sentence.english_text,
                  chinese_text: sentence.chinese_text ?? '',
                  speaker_name: sentence.speaker_name ?? '',
                  featured_words: sentence.featured_words.join(', '),
                  start_seconds: sentence.start_seconds?.toString() ?? '',
                  end_seconds: sentence.end_seconds?.toString() ?? '',
              }))
            : [newSentence()],
    };
}

/** The form as the server reads it. A saved lesson is updated with a POST that names its real method first. */
function payload(data: LessonDraft, status: Status, update: boolean) {
    return {
        ...(update ? { _method: 'put' } : {}),
        title: data.title,
        chinese_title: data.chinese_title,
        description: data.description,
        topic_name: data.topic_name,
        subtopic_name: data.subtopic_name,
        difficulty: data.difficulty,
        duration_minutes: data.duration_minutes,
        tags: words(data.tags),
        highlighted: data.highlighted,
        status,
        collection_ids: data.collection_ids,
        sentences: data.sentences.map((sentence) => ({
            id: sentence.id,
            english_text: sentence.english_text,
            chinese_text: sentence.chinese_text,
            speaker_name: sentence.speaker_name,
            featured_words: words(sentence.featured_words),
            start_seconds: sentence.start_seconds,
            end_seconds: sentence.end_seconds,
        })),
        audio: data.audio,
    };
}

export default function Edit({
    lesson,
    sentences,
    collection_ids,
    collections,
    has_audio = false,
    attempts_count = 0,
}: Props) {
    const page = usePage();
    const { topics } = page.props;
    const form = useForm<LessonDraft>(() => {
        const topicId = lesson?.topic_id ?? Number(new URLSearchParams(page.url.split('?')[1]).get('topic'));
        const topic = topics.find((topic) => topic.id === topicId);
        const subtopic = topic?.subtopics.find((subtopic) => subtopic.id === lesson?.subtopic_id);

        return draft(lesson, sentences, collection_ids, topic?.name ?? '', subtopic?.name ?? '');
    });
    const subtopicNames =
        topics.find((topic) => topic.name === form.data.topic_name)?.subtopics.map((subtopic) => subtopic.name) ?? [];
    const errors: Errors = form.errors;
    const rows = form.data.sentences;
    const cast = [...new Set(rows.map((sentence) => sentence.speaker_name.trim()).filter(Boolean))];
    const timedEmptyCount = rows.filter(
        (sentence) => hasBlankTranscript(sentence) && sentence.start_seconds !== '',
    ).length;

    const audioRef = useRef<HTMLAudioElement | null>(null);
    const playUntil = useRef<number | null>(null);
    const rowRefs = useRef(new Map<string, HTMLLIElement>());
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [paste, setPaste] = useState({ text: '', html: '' });
    const [pasteMode, setPasteMode] = useState<PasteMode>('append');
    const [isDetectingTiming, setIsDetectingTiming] = useState(false);
    const [timingNotice, setTimingNotice] = useState<TimingNotice | null>(null);
    const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
    const [focused, setFocusedKey] = useState<string | null>(null);
    // Auto-time and a paste can swap every row for new ones, and the selection then falls to the first.
    const focusedKey = rows.find((sentence) => sentence.key === focused)?.key ?? rows[0]?.key ?? null;

    // A file picked in this session plays from memory until it is saved.
    const objectUrl = useMemo(() => (form.data.audio ? URL.createObjectURL(form.data.audio) : null), [form.data.audio]);
    useEffect(() => {
        return () => {
            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
            }
        };
    }, [objectUrl]);

    // A replaced recording keeps its URL, so the time of the save tells the browser's cache they differ.
    const savedUrl =
        lesson && has_audio ? `/lessons/${lesson.id}/audio?v=${encodeURIComponent(lesson.updated_at)}` : null;
    const audioSource = objectUrl ?? savedUrl;

    function togglePlay() {
        const audio = audioRef.current;
        if (!audio || !audioSource) {
            return;
        }

        playUntil.current = null;
        if (audio.paused) {
            void audio.play().catch(() => {});
        } else {
            audio.pause();
        }
    }

    function seekTo(seconds: number) {
        const audio = audioRef.current;
        if (!audio) {
            return;
        }

        const clamped = Math.max(0, Math.min(seconds, duration || seconds));
        audio.currentTime = clamped;
        setCurrentTime(clamped);
        playUntil.current = null;
    }

    function playRange(start: number, end: number) {
        const audio = audioRef.current;
        if (!audio) {
            return;
        }

        audio.currentTime = start;
        playUntil.current = end;
        void audio.play().catch(() => {});
    }

    function setSentences(change: (sentences: SentenceDraft[]) => SentenceDraft[]) {
        form.setData((data) => ({ ...data, sentences: change(data.sentences) }));
    }

    function updateSentence(key: string, changes: Partial<SentenceDraft>) {
        setSentences((list) => list.map((sentence) => (sentence.key === key ? { ...sentence, ...changes } : sentence)));
    }

    function markTime(key: string, field: 'start_seconds' | 'end_seconds') {
        updateSentence(key, { [field]: (audioRef.current?.currentTime ?? currentTime).toFixed(3) });
    }

    function addSentence() {
        const fresh = newSentence();
        setSentences((list) => [...list, fresh]);
        setFocusedKey(fresh.key);
    }

    function removeSentence(key: string) {
        // Errors are keyed by a sentence's place in the list, which they no longer match once it changes.
        form.clearErrors();
        setSentences((list) => list.filter((sentence) => sentence.key !== key));
    }

    async function detectTiming(source: string | File | null) {
        if (!source) {
            return;
        }

        setIsDetectingTiming(true);
        setTimingNotice(null);

        try {
            const ranges = await detectSpokenRanges(source);
            if (ranges.length === 0) {
                setTimingNotice({ tone: 'error', text: 'No clear speech sections found.' });
                return;
            }

            let outcome: TimingNotice = { tone: 'success', text: `Timed all ${ranges.length} sentences.` };
            setSentences((list) => {
                // With nothing written yet, each stretch of speech becomes an empty row for the transcript to fill.
                if (list.every(hasBlankTranscript)) {
                    outcome = { tone: 'success', text: `Created ${ranges.length} timed sentence boxes.` };

                    return ranges.map(newSentence);
                }
                if (list.length !== ranges.length) {
                    outcome = {
                        tone: 'error',
                        text: `Found ${ranges.length} sections, but the transcript has ${list.length} sentences.`,
                    };

                    return list;
                }

                return list.map((sentence, index) => ({
                    ...sentence,
                    start_seconds: ranges[index].start.toFixed(3),
                    end_seconds: ranges[index].end.toFixed(3),
                }));
            });
            setTimingNotice(outcome);
            form.clearErrors();
        } catch {
            setTimingNotice({ tone: 'error', text: 'This audio could not be analyzed in the browser.' });
        } finally {
            setIsDetectingTiming(false);
        }
    }

    function pickAudio(file: File | null) {
        form.setData('audio', file);
        form.clearErrors('audio');
        setTimingNotice(null);
        setDuration(0);

        if (file && rows.every(hasBlankTranscript)) {
            void detectTiming(file);
        }
    }

    function importSentences(pasted: PastedSentence[]) {
        if (pasted.length === 0) {
            return;
        }

        const blank = rows.every(hasBlankTranscript);
        if (pasteMode === 'replace' && !blank) {
            setConfirmation({
                title: 'Replace the transcript?',
                description: `${rows.length} existing sentence${rows.length === 1 ? '' : 's'} will be replaced with ${pasted.length} pasted one${pasted.length === 1 ? '' : 's'}.`,
                confirmLabel: `Replace with ${pasted.length}`,
                onConfirm: () => applyPasted(pasted, true),
            });
            return;
        }

        applyPasted(pasted, blank);
    }

    function applyPasted(pasted: PastedSentence[], replacing: boolean) {
        const next = replacing ? fillOrReplace(rows, pasted) : [...rows, ...pasted.map(pastedSentence)];

        form.setData('sentences', next);
        form.clearErrors();
        setPaste({ text: '', html: '' });
        setFocusedKey(next[replacing ? 0 : rows.length].key);
    }

    /** A paste into the box is read at once, bold and all, without a second click. */
    function pasteTranscript(event: ClipboardEvent<HTMLTextAreaElement>) {
        const text = event.clipboardData.getData('text/plain');
        if (text === '') {
            return;
        }

        event.preventDefault();
        importSentences(sentencesFromPaste(text, event.clipboardData.getData('text/html')));
    }

    function save(status: Status) {
        form.transform((data) => payload(data, status, lesson !== null));
        // A saved lesson comes back with ids for its new sentences. Unless the server refused the form, the editor
        // starts over from those props, or saving twice would send the new sentences without ids and create them again.
        form.post(lesson ? `/admin/lessons/${lesson.id}` : '/admin/lessons', {
            forceFormData: true,
            preserveScroll: true,
            preserveState: 'errors',
        });
    }

    function submit(event: FormEvent) {
        event.preventDefault();
        // Enter saves without changing whether learners can see the lesson.
        save(form.data.status);
    }

    function destroyLesson() {
        if (!lesson) {
            return;
        }

        setConfirmation({
            title: `Delete “${lesson.title}”?`,
            description: 'This cannot be undone.',
            confirmLabel: 'Delete',
            destructive: true,
            onConfirm: () => router.delete(`/admin/lessons/${lesson.id}`, { onError: toastErrors }),
        });
    }

    // The shortcuts act on the newest state, so the listener below is attached once and calls through this ref.
    const shortcuts = useRef({ togglePlay, seekTo, markTime, focusedKey });
    useEffect(() => {
        shortcuts.current = { togglePlay, seekTo, markTime, focusedKey };
    });
    useEffect(() => {
        function onKey(event: KeyboardEvent) {
            const target = event.target;
            if (
                !(target instanceof HTMLElement) ||
                ['TEXTAREA', 'INPUT', 'SELECT'].includes(target.tagName) ||
                target.isContentEditable ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey
            ) {
                return;
            }

            const { togglePlay, seekTo, markTime, focusedKey } = shortcuts.current;
            const key = event.key.toLowerCase();
            if (event.code === 'Space' && target.tagName !== 'BUTTON') {
                togglePlay();
            } else if (key === '[' && focusedKey) {
                markTime(focusedKey, 'start_seconds');
            } else if (key === ']' && focusedKey) {
                markTime(focusedKey, 'end_seconds');
            } else if (key === 'j' || key === 'k') {
                seekTo((audioRef.current?.currentTime ?? 0) + (key === 'j' ? -0.1 : 0.1));
            } else {
                return;
            }

            event.preventDefault();
        }

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const activeKey =
        rows.find((sentence) => {
            const start = parseSeconds(sentence.start_seconds);
            const end = parseSeconds(sentence.end_seconds);

            return start !== null && end !== null && currentTime >= start && currentTime < end;
        })?.key ?? null;

    function toggleCollection(id: number) {
        form.setData((data) => ({
            ...data,
            collection_ids: data.collection_ids.includes(id)
                ? data.collection_ids.filter((other) => other !== id)
                : [...data.collection_ids, id],
        }));
    }

    const published = form.data.status === 'published';

    return (
        <form onSubmit={submit} className="flex flex-col" noValidate>
            <Head title={lesson ? `Studio · ${lesson.title}` : 'Studio · New lesson'} />
            <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
            <audio
                ref={audioRef}
                src={audioSource ?? undefined}
                preload="metadata"
                onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onTimeUpdate={(event) => {
                    const audio = event.currentTarget;
                    setCurrentTime(audio.currentTime);
                    if (playUntil.current !== null && audio.currentTime >= playUntil.current) {
                        audio.pause();
                        playUntil.current = null;
                    }
                }}
            />

            <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b bg-background/95 px-8 backdrop-blur">
                <div className="flex min-w-0 items-center gap-3">
                    <Link
                        href="/admin/lessons"
                        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-3.5" />
                        Library
                    </Link>
                    <span className="text-muted-foreground/40">/</span>
                    <h1 className="truncate font-display text-md font-bold tracking-tight text-ink">
                        {form.data.title || (lesson ? 'Edit lesson' : 'New lesson')}
                    </h1>
                    <StatusBadge status={form.data.status} />
                </div>
                <div className="flex shrink-0 items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={form.processing}
                        onClick={() => save('draft')}
                    >
                        {published ? 'Unpublish' : 'Save draft'}
                    </Button>
                    <Button type="button" size="sm" disabled={form.processing} onClick={() => save('published')}>
                        {form.processing ? 'Saving…' : published ? 'Save changes' : 'Publish'}
                    </Button>
                </div>
            </header>

            <div className="mx-auto w-full max-w-6xl px-8 pt-6 pb-32">
                <div className="grid grid-cols-[minmax(0,1fr)_280px] items-start gap-10">
                    <div className="flex min-w-0 flex-col gap-6">
                        <div className="grid grid-cols-2 gap-4">
                            <Field label="Title" error={errors.title}>
                                <Input
                                    value={form.data.title}
                                    aria-invalid={errors.title !== undefined}
                                    onChange={(event) => form.setData('title', event.target.value)}
                                    placeholder="Ordering coffee"
                                />
                            </Field>
                            <Field label="中文标题" error={errors.chinese_title}>
                                <Input
                                    lang="zh"
                                    value={form.data.chinese_title}
                                    aria-invalid={errors.chinese_title !== undefined}
                                    onChange={(event) => form.setData('chinese_title', event.target.value)}
                                    placeholder="点一杯咖啡"
                                />
                            </Field>
                        </div>

                        <div className={cn(audioSource && 'sticky top-14 z-10 -mx-2 bg-background px-2 pt-1 pb-2')}>
                            <AudioBand
                                audioSource={audioSource}
                                audioFilename={form.data.audio?.name ?? null}
                                uploadProgress={form.progress?.percentage ?? null}
                                isPlaying={isPlaying}
                                currentTime={currentTime}
                                duration={duration}
                                sentences={rows}
                                activeKey={activeKey}
                                focusedKey={focusedKey}
                                isDetectingTiming={isDetectingTiming}
                                timingNotice={timingNotice}
                                error={errors.audio}
                                onPickFile={pickAudio}
                                onDetectTiming={() => void detectTiming(form.data.audio ?? savedUrl)}
                                onTogglePlay={togglePlay}
                                onSeek={seekTo}
                                onSentenceClick={(key) => {
                                    setFocusedKey(key);
                                    rowRefs.current.get(key)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
                                }}
                            />
                        </div>

                        <section className="flex flex-col gap-3">
                            <div className="flex flex-col gap-2">
                                <h2 className="font-display text-md font-bold tracking-tight text-ink">
                                    Transcript{' '}
                                    <span className="font-sans text-sm font-normal text-muted-foreground">
                                        · {rows.length}
                                    </span>
                                </h2>
                                <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                                    <Kbd>Space</Kbd>
                                    play / pause
                                    <span className="text-muted-foreground/50">·</span>
                                    <Kbd>[</Kbd>
                                    <Kbd>]</Kbd>
                                    set start / end on selected sentence
                                    <span className="text-muted-foreground/50">·</span>
                                    <Kbd>J</Kbd>
                                    <Kbd>K</Kbd>
                                    step audio ±0.1s
                                </span>
                            </div>

                            <PasteImport
                                text={paste.text}
                                html={paste.html}
                                mode={pasteMode}
                                timedEmptyCount={timedEmptyCount}
                                onTextChange={(text) => setPaste({ text, html: '' })}
                                onModeChange={setPasteMode}
                                onPaste={pasteTranscript}
                                onApply={() => importSentences(sentencesFromPaste(paste.text, paste.html))}
                            />

                            {errors.sentences && (
                                <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                                    {errors.sentences}
                                </p>
                            )}

                            <datalist id="lesson-cast">
                                {cast.map((name) => (
                                    <option key={name} value={name} />
                                ))}
                            </datalist>

                            <ol className="flex flex-col gap-1">
                                {rows.map((sentence, index) => (
                                    <SentenceRow
                                        key={sentence.key}
                                        ref={(element) => {
                                            if (element) {
                                                rowRefs.current.set(sentence.key, element);
                                            } else {
                                                rowRefs.current.delete(sentence.key);
                                            }
                                        }}
                                        sentence={sentence}
                                        index={index}
                                        errors={errors}
                                        isActive={activeKey === sentence.key}
                                        isFocused={focusedKey === sentence.key}
                                        audioReady={duration > 0}
                                        removable={rows.length > 1}
                                        onFocus={() => setFocusedKey(sentence.key)}
                                        onChange={(changes) => updateSentence(sentence.key, changes)}
                                        onRemove={() => removeSentence(sentence.key)}
                                        onMark={(field) => markTime(sentence.key, field)}
                                        onPlay={playRange}
                                    />
                                ))}
                            </ol>

                            <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                onClick={addSentence}
                                className="self-start rounded-full text-muted-foreground"
                            >
                                <Plus data-icon="inline-start" />
                                Add sentence
                            </Button>
                        </section>
                    </div>

                    <aside className="flex flex-col gap-4">
                        <RailCard title="Status">
                            <div className="flex items-center justify-between gap-2">
                                <StatusBadge status={form.data.status} />
                                <span className="text-xs text-muted-foreground">
                                    {published ? 'Visible to learners' : 'Only visible here'}
                                </span>
                            </div>
                            <label className="flex cursor-pointer items-start justify-between gap-3 border-t pt-3">
                                <span className="flex flex-col gap-0.5">
                                    <span className="text-sm font-semibold text-ink">Feature on home</span>
                                    <span className="text-xs leading-relaxed text-muted-foreground">
                                        Shown in the trending row on the learner home page.
                                    </span>
                                </span>
                                <Checkbox
                                    checked={form.data.highlighted}
                                    onCheckedChange={(checked) => form.setData('highlighted', checked === true)}
                                    className="mt-0.5"
                                />
                            </label>
                        </RailCard>

                        <RailCard title="Organization">
                            <Field label="Topic" error={errors.topic_name}>
                                <CreatableSelect
                                    value={form.data.topic_name}
                                    options={topics.map((topic) => topic.name)}
                                    placeholder="Select a topic"
                                    newOptionLabel="Add new topic…"
                                    onChange={(name) =>
                                        form.setData({ ...form.data, topic_name: name, subtopic_name: '' })
                                    }
                                />
                            </Field>
                            <Field label="Subtopic" error={errors.subtopic_name}>
                                <CreatableSelect
                                    key={form.data.topic_name}
                                    value={form.data.subtopic_name}
                                    options={subtopicNames}
                                    placeholder="Select a subtopic"
                                    newOptionLabel="Add new subtopic…"
                                    onChange={(name) => form.setData('subtopic_name', name)}
                                />
                            </Field>
                            <Field label="Difficulty" error={errors.difficulty}>
                                <Select
                                    value={form.data.difficulty}
                                    onValueChange={(level) => form.setData('difficulty', level as Difficulty)}
                                >
                                    <SelectTrigger className="w-full">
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
                        </RailCard>

                        <RailCard title="Cast">
                            <p className="text-xs leading-relaxed text-muted-foreground">
                                Names reused across sentences. Click one to assign it to the selected row.
                            </p>
                            {cast.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                    {cast.map((name) => (
                                        <button
                                            key={name}
                                            type="button"
                                            onClick={() =>
                                                focusedKey && updateSentence(focusedKey, { speaker_name: name })
                                            }
                                            className="inline-flex items-center rounded-full border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:border-primary/40 hover:bg-primary/5"
                                        >
                                            {name}
                                        </button>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs text-muted-foreground">
                                    No speakers yet — type a name on a sentence row.
                                </p>
                            )}
                        </RailCard>

                        <RailCard title="Collections">
                            {collections.length === 0 ? (
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                    No collections yet.{' '}
                                    <Link href="/admin/collections/create" className="text-primary hover:underline">
                                        Create one
                                    </Link>{' '}
                                    to group lessons on the home page.
                                </p>
                            ) : (
                                <div className="flex flex-col gap-2">
                                    {collections.map((collection) => (
                                        <label
                                            key={collection.id}
                                            className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground"
                                        >
                                            <Checkbox
                                                checked={form.data.collection_ids.includes(collection.id)}
                                                onCheckedChange={() => toggleCollection(collection.id)}
                                            />
                                            <span className="truncate">{collection.name}</span>
                                        </label>
                                    ))}
                                </div>
                            )}
                        </RailCard>

                        <RailCard title="Details">
                            <Field label="Duration (minutes)" error={errors.duration_minutes}>
                                <Input
                                    type="number"
                                    min={1}
                                    max={120}
                                    value={form.data.duration_minutes}
                                    aria-invalid={errors.duration_minutes !== undefined}
                                    onChange={(event) => form.setData('duration_minutes', event.target.value)}
                                    placeholder="8"
                                />
                            </Field>
                            <Field label="Tags" error={errorAt(errors, 'tags')}>
                                <Input
                                    value={form.data.tags}
                                    aria-invalid={errorAt(errors, 'tags') !== undefined}
                                    onChange={(event) => form.setData('tags', event.target.value)}
                                    placeholder="Requests, Politeness"
                                />
                            </Field>
                            <Field label="Description" error={errors.description}>
                                <Textarea
                                    value={form.data.description}
                                    aria-invalid={errors.description !== undefined}
                                    onChange={(event) => form.setData('description', event.target.value)}
                                    placeholder="Common phrases at the counter"
                                    rows={3}
                                    className="resize-none bg-background leading-relaxed"
                                />
                            </Field>
                        </RailCard>

                        {lesson && (
                            <RailCard title="Danger zone">
                                <Button
                                    type="button"
                                    variant="destructive"
                                    size="sm"
                                    className="w-full"
                                    disabled={attempts_count > 0}
                                    onClick={destroyLesson}
                                >
                                    <Trash2 data-icon="inline-start" />
                                    Delete lesson
                                </Button>
                                {attempts_count > 0 && (
                                    <p className="text-xs leading-relaxed text-muted-foreground">
                                        Learners have practiced this lesson, so it can’t be deleted. Unpublish it
                                        instead.
                                    </p>
                                )}
                            </RailCard>
                        )}
                    </aside>
                </div>
            </div>
        </form>
    );
}

function RailCard({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="flex flex-col gap-3 rounded-[14px] border border-line p-4 text-sm">
            <h2 className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{title}</h2>
            {children}
        </section>
    );
}

/** The paste box: lines alternate English and Chinese, and become sentences the moment they are pasted. */
function PasteImport({
    text,
    html,
    mode,
    timedEmptyCount,
    onTextChange,
    onModeChange,
    onPaste,
    onApply,
}: {
    text: string;
    html: string;
    mode: PasteMode;
    timedEmptyCount: number;
    onTextChange: (text: string) => void;
    onModeChange: (mode: PasteMode) => void;
    onPaste: (event: ClipboardEvent<HTMLTextAreaElement>) => void;
    onApply: () => void;
}) {
    const pasted = sentencesFromPaste(text, html);
    const pairs = pasted.length;
    const bold = pasted.reduce((total, sentence) => total + sentence.featuredWords.length, 0);
    const applyLabel =
        pairs === 0
            ? 'Paste to import'
            : timedEmptyCount > 0
              ? `Fill ${Math.min(pairs, timedEmptyCount)} timed boxes`
              : mode === 'replace'
                ? `Replace with ${pairs}`
                : `Append ${pairs}`;

    return (
        <div className="flex flex-col gap-2.5 rounded-[14px] bg-surface p-3">
            <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <ClipboardPaste className="size-3.5" />
                    Paste bilingual lines
                </span>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                    {pairs > 0
                        ? `${pairs} pair${pairs === 1 ? '' : 's'}${bold > 0 ? ` · ${bold} bold` : ''}`
                        : 'Paste once to fill · English, then 中文'}
                </span>
            </div>

            <Textarea
                value={text}
                onChange={(event) => onTextChange(event.target.value)}
                onPaste={onPaste}
                rows={3}
                aria-label="Paste transcript text"
                placeholder={'Hello, how are you?\n你好，最近怎么样？'}
                className="min-h-20 resize-y bg-background px-3 leading-relaxed"
            />

            <p className="text-[11px] leading-relaxed text-muted-foreground">
                Google Docs bold text becomes featured words. Smart and spaced apostrophes are cleaned up.
            </p>

            <div className="flex items-center justify-between gap-2">
                <Segmented
                    label="Paste mode"
                    value={mode}
                    onChange={onModeChange}
                    options={[
                        { value: 'append', label: 'Append' },
                        { value: 'replace', label: 'Replace' },
                    ]}
                />

                <Button type="button" size="sm" disabled={pairs === 0} onClick={onApply}>
                    {applyLabel}
                </Button>
            </div>
        </div>
    );
}

const CREATE_NEW = '__create_new__';

/** A select of existing names whose last option swaps it for a text input, to name something new. */
function CreatableSelect({
    value,
    options,
    placeholder,
    newOptionLabel,
    onChange,
}: {
    value: string;
    options: string[];
    placeholder: string;
    newOptionLabel: string;
    onChange: (value: string) => void;
}) {
    const existing = options.includes(value);
    const [creating, setCreating] = useState(value !== '' && !existing);

    if (creating) {
        return (
            <div className="flex gap-1.5">
                <Input
                    autoFocus
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    placeholder="Type a new name"
                    className="h-9"
                />
                {options.length > 0 && (
                    <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        onClick={() => {
                            setCreating(false);
                            onChange('');
                        }}
                    >
                        Cancel
                    </Button>
                )}
            </div>
        );
    }

    return (
        <Select
            value={existing ? value : ''}
            onValueChange={(next) => {
                setCreating(next === CREATE_NEW);
                onChange(next === CREATE_NEW ? '' : next);
            }}
        >
            <SelectTrigger className="w-full">
                <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
                {options.map((option) => (
                    <SelectItem key={option} value={option}>
                        {option}
                    </SelectItem>
                ))}
                <SelectItem value={CREATE_NEW}>+ {newOptionLabel}</SelectItem>
            </SelectContent>
        </Select>
    );
}

function SentenceRow({
    ref,
    sentence,
    index,
    errors,
    isActive,
    isFocused,
    audioReady,
    removable,
    onFocus,
    onChange,
    onRemove,
    onMark,
    onPlay,
}: {
    ref: (element: HTMLLIElement | null) => void;
    sentence: SentenceDraft;
    index: number;
    errors: Errors;
    isActive: boolean;
    isFocused: boolean;
    audioReady: boolean;
    removable: boolean;
    onFocus: () => void;
    onChange: (changes: Partial<SentenceDraft>) => void;
    onRemove: () => void;
    onMark: (field: 'start_seconds' | 'end_seconds') => void;
    onPlay: (start: number, end: number) => void;
}) {
    const start = parseSeconds(sentence.start_seconds);
    const end = parseSeconds(sentence.end_seconds);
    const playable = audioReady && start !== null && end !== null && end > start;
    const error = errorAt(errors, `sentences.${index}`);

    return (
        <li
            ref={ref}
            onFocus={onFocus}
            onClick={onFocus}
            className={cn(
                'group relative flex gap-4 rounded-lg border border-transparent px-2 py-3 transition-colors',
                isFocused && 'border-primary/25 bg-muted/50',
                isActive && 'bg-primary/[0.05]',
                isFocused && isActive && 'border-primary/25 bg-primary/[0.07]',
            )}
        >
            <div
                className={cn(
                    'w-7 shrink-0 pt-2 text-right font-mono text-xs tabular-nums transition-colors',
                    isActive
                        ? 'font-semibold text-primary'
                        : isFocused
                          ? 'font-semibold text-foreground'
                          : 'text-muted-foreground/60',
                )}
            >
                {String(index + 1).padStart(2, '0')}
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Textarea
                    value={sentence.english_text}
                    onChange={(event) => onChange({ english_text: event.target.value })}
                    placeholder="English sentence"
                    aria-label={`English for sentence ${index + 1}`}
                    rows={2}
                    className="resize-none bg-background leading-relaxed"
                />
                <Textarea
                    lang="zh"
                    value={sentence.chinese_text}
                    onChange={(event) => onChange({ chinese_text: event.target.value })}
                    placeholder="中文翻译 (optional)"
                    aria-label={`Chinese for sentence ${index + 1}`}
                    rows={1}
                    className="min-h-8 resize-none bg-background py-1.5 leading-relaxed text-muted-foreground"
                />
                <div className="flex gap-2">
                    <Input
                        value={sentence.speaker_name}
                        onChange={(event) => onChange({ speaker_name: event.target.value })}
                        list="lesson-cast"
                        placeholder="Speaker (e.g. 顾客)"
                        aria-label={`Speaker for sentence ${index + 1}`}
                        className="w-36 shrink-0"
                    />
                    <Input
                        value={sentence.featured_words}
                        onChange={(event) => onChange({ featured_words: event.target.value })}
                        placeholder="Featured words (e.g. latte, oat)"
                        aria-label={`Featured words for sentence ${index + 1}`}
                    />
                </div>
                {error && <p className="text-xs text-destructive">{error}</p>}
            </div>

            <div className="flex shrink-0 flex-col items-end gap-2">
                <div className="flex items-center gap-1 font-mono text-[11px] tabular-nums">
                    <TimestampPill
                        value={start}
                        label="set start"
                        title="Set start to current playhead ([)"
                        onClick={() => onMark('start_seconds')}
                    />
                    <span className="text-muted-foreground/40">→</span>
                    <TimestampPill
                        value={end}
                        label="set end"
                        title="Set end to current playhead (])"
                        onClick={() => onMark('end_seconds')}
                    />
                </div>

                <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => playable && onPlay(start, end)}
                        disabled={!playable}
                        title="Play this sentence"
                        aria-label={`Play sentence ${index + 1}`}
                        className="rounded-full text-muted-foreground disabled:opacity-30"
                    >
                        <Play className="size-3 translate-x-px fill-current" />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={(event) => {
                            event.stopPropagation();
                            onRemove();
                        }}
                        disabled={!removable}
                        title="Remove sentence"
                        aria-label={`Remove sentence ${index + 1}`}
                        className="rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-30"
                    >
                        <Trash2 className="size-3" />
                    </Button>
                </div>
            </div>
        </li>
    );
}

/** A sentence's start or end. Clicking it takes the time the playhead is at. */
function TimestampPill({
    value,
    label,
    title,
    onClick,
}: {
    value: number | null;
    label: string;
    title: string;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            title={title}
            className={cn(
                'inline-flex h-6 items-center rounded-md px-2 transition-colors',
                value !== null
                    ? 'text-foreground hover:bg-foreground/8'
                    : 'border border-dashed border-muted-foreground/30 text-muted-foreground/70 hover:border-foreground/40 hover:text-foreground',
            )}
        >
            {value !== null ? formatClock(value) : label}
        </button>
    );
}
