import { Link } from '@inertiajs/react';
import {
    ArrowRight,
    BookOpen,
    Briefcase,
    Check,
    Clock,
    Coffee,
    Heart,
    House,
    Layers,
    Lock,
    type LucideIcon,
    MessageSquare,
    Plane,
    Tv,
} from 'lucide-react';
import type { ReactNode } from 'react';

import { levelRange, plural } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { CollectionTile, LessonCard, Tint } from '@/types';

export const TOPIC_ICONS: Record<string, LucideIcon> = {
    clock: Clock,
    briefcase: Briefcase,
    plane: Plane,
    coffee: Coffee,
    message: MessageSquare,
    book: BookOpen,
    tv: Tv,
    heart: Heart,
    home: House,
};

export function TopicIcon({ icon, className }: { icon: string; className?: string }) {
    const Icon = TOPIC_ICONS[icon] ?? BookOpen;

    return <Icon className={className} strokeWidth={2} />;
}

/** The rounded square a topic's icon sits in. `plain` is the white tile used on tinted cards. */
export function IconTile({
    icon,
    tint,
    plain = false,
    className,
}: {
    icon: string;
    tint: Tint;
    plain?: boolean;
    className?: string;
}) {
    return (
        <span
            className={cn(
                `tint-${tint} flex size-11 shrink-0 items-center justify-center rounded-[12px] text-(--tint-ink)`,
                plain ? 'bg-white' : 'bg-(--tint)',
                className,
            )}
        >
            <TopicIcon icon={icon} className="size-[22px]" />
        </span>
    );
}

export function LevelBadge({ children, className }: { children: ReactNode; className?: string }) {
    return (
        <span
            className={cn(
                'shrink-0 rounded-[6px] bg-surface px-2 py-1 text-xs font-bold tracking-[0.06em] text-ink uppercase',
                className,
            )}
        >
            {children}
        </span>
    );
}

export function ScoreChip({ score, className }: { score: number; className?: string }) {
    return (
        <span
            className={cn(
                'rounded-[6px] px-2 py-1 font-display text-[14px] leading-4 font-bold',
                score >= 85 ? 'bg-primary-soft text-primary-strong' : 'bg-surface text-ink',
                className,
            )}
        >
            {score}
        </span>
    );
}

export function ProgressBar({
    value,
    max,
    className,
    barClassName,
}: {
    value: number;
    max: number;
    className?: string;
    barClassName?: string;
}) {
    const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;

    return (
        <span className={cn('flex h-1 overflow-hidden rounded-full bg-line', className)}>
            <span className={cn('rounded-full bg-ink', barClassName)} style={{ width: `${percent}%` }} />
        </span>
    );
}

/** What the right edge of a lesson says: locked, a score, how far along, or an arrow to start. */
function LessonState({ lesson }: { lesson: LessonCard }) {
    const { progress } = lesson;

    if (lesson.is_locked) {
        return <Lock className="size-4 text-muted-foreground" aria-label="Members only" />;
    }
    if (progress.status === 'done') {
        return (
            <span className="flex items-center gap-2">
                <Check className="size-4 text-ink" strokeWidth={3} aria-label="Done" />
                {progress.score !== null && <ScoreChip score={progress.score} />}
            </span>
        );
    }
    if (progress.status === 'in_progress') {
        return (
            <span className="flex w-[72px] flex-col gap-1.5">
                <span className="text-right text-sm font-bold text-ink">
                    {progress.recorded} of {lesson.sentence_count}
                </span>
                <ProgressBar value={progress.recorded} max={lesson.sentence_count} />
            </span>
        );
    }

    return (
        <span className="flex size-8 items-center justify-center rounded-full bg-ink text-white transition-transform group-hover:translate-x-0.5">
            <ArrowRight className="size-4" strokeWidth={2.5} />
        </span>
    );
}

function LessonTags({ tags }: { tags: string[] }) {
    return (
        <>
            {tags.slice(0, 2).map((tag) => (
                <span
                    key={tag}
                    className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-xs whitespace-nowrap text-muted-foreground"
                >
                    {tag}
                </span>
            ))}
            {tags.length > 2 && <span className="text-xs text-muted-foreground">+{tags.length - 2}</span>}
        </>
    );
}

/** Names the first collection a lesson is in, and counts the rest. */
function CollectionTag({ collections, className }: { collections: LessonCard['collections']; className?: string }) {
    const [first, ...more] = collections;
    if (!first) {
        return null;
    }

    return (
        <span
            className={cn(
                'flex shrink-0 items-center gap-1 rounded-full border border-line px-2 py-px text-xs font-semibold whitespace-nowrap text-muted-foreground',
                className,
            )}
        >
            <Layers className="size-3" />
            {first.name}
            {more.length > 0 && ` +${more.length}`}
        </span>
    );
}

/** One lesson in a list. A collection's own page leaves the collection off its rows. */
export function LessonRow({ lesson, showCollections = true }: { lesson: LessonCard; showCollections?: boolean }) {
    const collections = showCollections ? lesson.collections : [];
    const minutes = lesson.duration_minutes ? `${lesson.duration_minutes} min` : null;

    return (
        <Link
            href={`/lessons/${lesson.id}`}
            className="group flex items-center gap-4 border-b border-line py-3.5 sm:gap-5"
        >
            {lesson.is_locked ? (
                <span className="flex size-11 shrink-0 items-center justify-center rounded-[12px] bg-surface text-muted-foreground">
                    <Lock className="size-5" />
                </span>
            ) : (
                <IconTile icon={lesson.topic.icon} tint={lesson.topic.tint} />
            )}
            <span className="flex min-w-0 grow flex-col gap-1">
                <span className="flex min-w-0 items-center gap-2.5">
                    <span
                        className={cn(
                            'font-display text-md font-bold lg:truncate',
                            lesson.is_locked ? 'text-[#9a9a9a]' : 'text-ink',
                        )}
                    >
                        {lesson.title}
                    </span>
                    <CollectionTag collections={collections} className="hidden lg:flex" />
                </span>
                <span className="hidden truncate text-sm text-muted-foreground lg:block">
                    {lesson.is_locked ? 'A membership unlocks this and every other lesson.' : quoted(lesson.preview)}
                </span>
                <span className="flex flex-wrap items-center gap-1.5 lg:hidden">
                    <span className="pr-0.5 text-sm text-muted-foreground">
                        <span className="uppercase">{lesson.difficulty}</span>
                        {minutes && ` · ${minutes}`}
                    </span>
                    <LessonTags tags={lesson.tags} />
                    <CollectionTag collections={collections} />
                </span>
            </span>
            <LevelBadge className="hidden lg:block">{lesson.difficulty}</LevelBadge>
            <span className="hidden w-56 shrink-0 items-center gap-1.5 lg:flex">
                <LessonTags tags={lesson.tags} />
                {minutes && <span className="shrink-0 pl-1 text-sm text-muted-foreground">{minutes}</span>}
            </span>
            <span className="flex shrink-0 justify-end sm:w-[88px]">
                <LessonState lesson={lesson} />
            </span>
        </Link>
    );
}

/** A collection as a stack of cards in its topic's tint. */
export function CollectionCard({
    collection,
    showProgress,
    className,
}: {
    collection: CollectionTile;
    showProgress: boolean;
    className?: string;
}) {
    return (
        <Link
            href={`/collections/${collection.id}`}
            className={cn(`tint-${collection.tint} group relative flex min-w-0 flex-col pt-3`, className)}
        >
            <span className="absolute inset-x-7 top-0 h-10 rounded-[16px] bg-(--tint-deep)" />
            <span className="absolute inset-x-3.5 top-1.5 h-10 rounded-[18px] bg-(--tint-mid)" />
            <span className="relative flex grow flex-col gap-7 rounded-[20px] bg-(--tint) p-5">
                <span className="flex items-start justify-between">
                    <IconTile icon={collection.icon} tint={collection.tint} plain />
                    <span className="text-xs font-bold tracking-[0.06em] text-ink">
                        {levelRange(collection.levels)}
                    </span>
                </span>
                <span className="flex grow flex-col gap-1.5">
                    <span className="font-display text-[20px] leading-6 font-black tracking-tight text-ink">
                        {collection.name}
                    </span>
                    <span className="text-sm text-(--tint-text)">{collection.description}</span>
                </span>
                <span className="flex flex-col gap-2">
                    <span className="flex items-baseline justify-between text-sm">
                        <span className="font-semibold text-ink">{plural(collection.lessons_count, 'lesson')}</span>
                        <span className="text-(--tint-text)">
                            {showProgress
                                ? collection.done_count > 0
                                    ? `${collection.done_count} done`
                                    : 'Not started'
                                : `About ${collection.minutes} min`}
                        </span>
                    </span>
                    {showProgress && (
                        <ProgressBar
                            value={collection.done_count}
                            max={collection.lessons_count}
                            className="bg-(--tint-ink)/16"
                            barClassName="bg-(--tint-ink)"
                        />
                    )}
                </span>
            </span>
        </Link>
    );
}

export function SectionHeading({ title, note, action }: { title: string; note?: string; action?: ReactNode }) {
    return (
        <div className="flex items-baseline justify-between gap-4">
            <div className="flex flex-col gap-x-3 sm:flex-row sm:items-baseline">
                <h2 className="font-display text-[22px] leading-7 font-bold tracking-[-0.01em] text-ink">{title}</h2>
                {note && <span className="text-sm text-muted-foreground">{note}</span>}
            </div>
            {action}
        </div>
    );
}

export function quoted(text: string | null): string {
    return text ? `"${text}"` : '';
}
