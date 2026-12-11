import { Link, usePage } from '@inertiajs/react';
import { ArrowLeft, BookOpen, Layers } from 'lucide-react';
import type { ReactNode } from 'react';

import { LogoMark } from '@/components/brand';
import { cn } from '@/lib/utils';

const NAV = [
    { href: '/admin/lessons', label: 'Library', icon: BookOpen },
    { href: '/admin/collections', label: 'Collections', icon: Layers },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
    const page = usePage();
    const path = page.url.split('?')[0];
    const { toast } = page.flash;

    return (
        <div className="flex h-screen overflow-hidden bg-white">
            <aside className="flex w-52 shrink-0 flex-col border-r border-line bg-white">
                <div className="flex h-14 shrink-0 items-center gap-2 px-5">
                    <LogoMark className="size-7 shrink-0" />
                    <span className="font-display text-md font-black tracking-tight text-ink">Studio</span>
                </div>

                <nav className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-3 pt-2" aria-label="Studio">
                    {NAV.map((item) => {
                        const active = path.startsWith(item.href);

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                aria-current={active ? 'page' : undefined}
                                className={cn(
                                    'flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-base leading-[18px] font-medium text-ink transition-colors',
                                    active ? 'bg-ink font-semibold text-white' : 'hover:bg-surface',
                                )}
                            >
                                <item.icon className={cn('size-[18px] shrink-0', active && 'text-primary')} />
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                <div className="shrink-0 border-t border-line px-3 py-3">
                    <Link
                        href="/"
                        className="flex items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-surface hover:text-ink"
                    >
                        <ArrowLeft className="size-4" />
                        Back to app
                    </Link>
                </div>
            </aside>

            <main className="relative flex min-w-0 flex-1 flex-col overflow-y-auto">
                {typeof toast === 'string' && (
                    <div
                        role="status"
                        className="flex h-9 shrink-0 items-center justify-center bg-primary-soft px-6 text-sm font-semibold text-primary-strong"
                    >
                        {toast}
                    </div>
                )}
                {children}
            </main>
        </div>
    );
}
