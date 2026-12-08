import { Link, usePage } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';

import { Logo } from '@/components/brand';
import { cn } from '@/lib/utils';

const TABS = [
    { label: 'Lessons', href: '/admin/lessons' },
    { label: 'Topics', href: '/admin/topics' },
    { label: 'Collections', href: '/admin/collections' },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
    const { url } = usePage();

    return (
        <div className="min-h-svh bg-white">
            <header className="border-b border-line">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-3 px-6 py-4">
                    <Link href="/admin/lessons" className="flex items-center gap-3">
                        <Logo />
                        <span className="rounded-[6px] bg-ink px-2 py-1 text-xs font-bold tracking-wide text-white uppercase">
                            Admin
                        </span>
                    </Link>
                    <nav className="flex grow items-center gap-1" aria-label="Admin">
                        {TABS.map((tab) => {
                            const active = url.startsWith(tab.href);

                            return (
                                <Link
                                    key={tab.href}
                                    href={tab.href}
                                    aria-current={active ? 'page' : undefined}
                                    className={cn(
                                        'rounded-[10px] px-3.5 py-2 text-base font-medium text-ink',
                                        active ? 'bg-ink font-semibold text-white' : 'hover:bg-surface',
                                    )}
                                >
                                    {tab.label}
                                </Link>
                            );
                        })}
                    </nav>
                    <Link href="/" className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                        <ArrowLeft className="size-4" />
                        Back to the app
                    </Link>
                </div>
            </header>
            <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
        </div>
    );
}
