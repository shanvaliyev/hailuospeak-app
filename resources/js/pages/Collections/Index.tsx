import { usePage } from '@inertiajs/react';

import { CollectionCard } from '@/components/catalog';
import { plural } from '@/lib/format';
import type { CollectionTile } from '@/types';

export default function CollectionsIndex({ collections }: { collections: CollectionTile[] }) {
    const { user } = usePage().props.auth;

    return (
        <div className="flex flex-col gap-8">
            <header className="flex flex-col gap-2">
                <h1 className="font-display text-[36px] leading-10 font-black tracking-tight text-ink sm:text-[48px] sm:leading-[52px]">
                    Collections
                </h1>
                <p className="text-md text-muted-foreground">
                    {collections.length > 0
                        ? `${plural(collections.length, 'set')} of lessons that belong together. Pick one and work through it.`
                        : 'No collections yet. Check back soon.'}
                </p>
            </header>
            <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
                {collections.map((collection) => (
                    <CollectionCard key={collection.id} collection={collection} showProgress={user !== null} />
                ))}
            </div>
        </div>
    );
}
