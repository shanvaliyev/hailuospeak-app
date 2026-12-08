import { Link } from '@inertiajs/react';
import { Plus } from 'lucide-react';

import { type Collection, DeleteButton, MoveButtons, PageHeader, reposition } from '@/components/admin';
import { Button } from '@/components/ui/button';
import { plural } from '@/lib/format';

type CollectionRow = Collection & { lessons_count: number };

export default function Index({ collections }: { collections: CollectionRow[] }) {
    return (
        <div className="flex flex-col gap-8">
            <PageHeader title="Collections" note="Sets of lessons, listed in the order learners see them.">
                <Button asChild>
                    <Link href="/admin/collections/create">
                        <Plus />
                        New collection
                    </Link>
                </Button>
            </PageHeader>

            {collections.length === 0 ? (
                <p className="rounded-[14px] border border-dashed border-line px-4 py-5 text-sm text-muted-foreground">
                    No collections yet.
                </p>
            ) : (
                <ul className="flex flex-col rounded-[14px] border border-line">
                    {collections.map((collection, index) => {
                        const url = `/admin/collections/${collection.id}`;

                        return (
                            <li
                                key={collection.id}
                                className="flex items-center gap-4 border-b border-line p-4 last:border-b-0"
                            >
                                <Link href={`${url}/edit`} className="flex min-w-0 grow flex-col gap-0.5">
                                    <span className="text-base font-semibold text-ink">{collection.name}</span>
                                    {collection.description && (
                                        <span className="truncate text-sm text-muted-foreground">
                                            {collection.description}
                                        </span>
                                    )}
                                </Link>
                                <span className="hidden shrink-0 text-sm text-muted-foreground sm:block">
                                    {plural(collection.lessons_count, 'lesson')}
                                </span>
                                <div className="flex shrink-0 items-center gap-1">
                                    <MoveButtons
                                        name={collection.name}
                                        index={index}
                                        count={collections.length}
                                        onMove={(to) => reposition(url, to)}
                                    />
                                    <Button variant="outline" size="sm" asChild>
                                        <Link href={`${url}/edit`}>Edit</Link>
                                    </Button>
                                    <DeleteButton
                                        url={url}
                                        name={collection.name}
                                        description="The collection is removed for good. Its lessons stay in the catalogue."
                                    />
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
