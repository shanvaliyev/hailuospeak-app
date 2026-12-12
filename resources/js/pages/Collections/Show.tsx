import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';

import { CatalogHeader, LessonList } from '@/components/lesson-list';
import type { CollectionTile, LessonCard } from '@/types';

interface Props {
    collection: CollectionTile;
    lessons: LessonCard[];
}

export default function CollectionShow({ collection, lessons }: Props) {
    return (
        <div className="flex flex-col gap-6">
            <Link
                href="/collections"
                className="flex items-center gap-2 text-[14px] font-semibold text-muted-foreground hover:text-ink"
            >
                <ArrowLeft className="size-4" strokeWidth={2.5} />
                Collections
            </Link>

            <CatalogHeader icon={collection.icon} tint={collection.tint} title={collection.name} lessons={lessons} />
            <LessonList
                key={collection.id}
                lessons={lessons}
                showCollections={false}
                empty="This collection has no lessons yet."
            />
        </div>
    );
}
