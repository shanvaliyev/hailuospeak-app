import { Link, usePage } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';

import { CatalogHero, LessonList } from '@/components/lesson-list';
import { levelRange, plural } from '@/lib/format';
import type { CollectionTile, LessonCard } from '@/types';

interface Props {
    collection: CollectionTile;
    lessons: LessonCard[];
}

export default function CollectionShow({ collection, lessons }: Props) {
    const { user } = usePage().props.auth;

    return (
        <div className="flex flex-col gap-8">
            <Link
                href="/collections"
                className="flex items-center gap-2 text-[14px] font-semibold text-muted-foreground hover:text-ink"
            >
                <ArrowLeft className="size-4" strokeWidth={2.5} />
                Collections
            </Link>

            <CatalogHero
                stacked
                tint={collection.tint}
                icon={collection.icon}
                eyebrow={`Collection · ${plural(collection.lessons_count, 'lesson')}`}
                title={collection.name}
                description={collection.description && `${collection.description} Pick any lesson, in any order.`}
                chips={[
                    levelRange(collection.levels),
                    collection.minutes ? `About ${collection.minutes} min` : null,
                    plural(collection.sentences_count, 'sentence'),
                ]}
                stats={
                    user && collection.lessons_count
                        ? {
                              done: collection.done_count,
                              total: collection.lessons_count,
                              averageScore: collection.average_score,
                          }
                        : null
                }
            />

            <LessonList lessons={lessons} empty="This collection has no lessons yet." />
        </div>
    );
}
