import { Link, usePage } from '@inertiajs/react';
import { ChartNoAxesColumn, Columns2, House, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { Logo } from '@/components/brand';
import { TOPIC_ICONS } from '@/components/catalog';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { levelName } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { User } from '@/types';

type Section = 'home' | 'topics' | 'progress' | `topic:${string}` | null;

const TABS: { section: Section; label: string; href: string; icon: LucideIcon }[] = [
    { section: 'home', label: 'Home', href: '/', icon: House },
    { section: 'topics', label: 'Topics', href: '/topics', icon: Columns2 },
    { section: 'progress', label: 'Progress', href: '/progress', icon: ChartNoAxesColumn },
];

function currentSection(url: string): Section {
    const path = url.split('?')[0];
    const topic = path.match(/^\/topics\/(\d+)/);
    if (topic) {
        return `topic:${topic[1]}`;
    }
    if (path === '/') {
        return 'home';
    }
    if (path.startsWith('/topics') || path.startsWith('/lessons') || path.startsWith('/collections')) {
        return 'topics';
    }

    return path.startsWith('/progress') ? 'progress' : null;
}

function NavItem({
    href,
    icon: Icon,
    label,
    count,
    active,
}: {
    href: string;
    icon: LucideIcon;
    label: string;
    count?: number;
    active: boolean;
}) {
    return (
        <Link
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
                'flex items-center gap-3 rounded-[12px] px-3.5 py-[11px] text-base leading-[18px] font-medium text-ink transition-colors',
                active ? 'bg-ink font-semibold text-white' : 'hover:bg-surface',
            )}
        >
            <Icon className={cn('size-5 shrink-0', active && 'text-primary')} strokeWidth={2} />
            <span className="grow truncate">{label}</span>
            {count !== undefined && (
                <span className={cn('text-xs', active ? 'text-white/70' : 'text-muted-foreground')}>{count}</span>
            )}
        </Link>
    );
}

function Avatar({ user, className }: { user: User; className?: string }) {
    const initial = user.name.trim().charAt(0).toUpperCase();

    return (
        <span
            className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-full bg-listen font-display text-[16px] font-black text-white',
                className,
            )}
        >
            {initial}
        </span>
    );
}

function AccountMenu({ user, children }: { user: User; children: ReactNode }) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-52">
                <DropdownMenuLabel>{user.phone_number}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                    <Link href="/profile">Profile</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <Link href="/pricing">Membership</Link>
                </DropdownMenuItem>
                {user.is_admin && (
                    <DropdownMenuItem asChild>
                        <Link href="/admin/lessons">Admin</Link>
                    </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                    <Link href="/logout" method="post" as="button" className="w-full">
                        Log out
                    </Link>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export default function AppLayout({ children }: { children: ReactNode }) {
    const page = usePage();
    const { auth, topics } = page.props;
    const section = currentSection(page.url);
    const user = auth.user;

    return (
        <div className="min-h-svh lg:pl-60">
            <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col justify-between gap-6 border-r border-line bg-white px-5 py-7 lg:flex">
                <div className="flex min-h-0 flex-col gap-8">
                    <Link href="/" className="px-2">
                        <Logo />
                    </Link>
                    <nav className="flex min-h-0 flex-col gap-4 overflow-y-auto" aria-label="Main">
                        <div className="flex flex-col gap-0.5">
                            {TABS.map((tab) => (
                                <NavItem
                                    key={tab.label}
                                    href={tab.href}
                                    icon={tab.icon}
                                    label={tab.label}
                                    active={section === tab.section}
                                />
                            ))}
                        </div>
                        <div className="flex flex-col gap-0.5 border-t border-line pt-4">
                            {topics.map((topic) => (
                                <NavItem
                                    key={topic.id}
                                    href={`/topics/${topic.id}`}
                                    icon={TOPIC_ICONS[topic.icon] ?? TOPIC_ICONS.book}
                                    label={topic.name}
                                    count={topic.lessons_count}
                                    active={section === `topic:${topic.id}`}
                                />
                            ))}
                        </div>
                    </nav>
                </div>
                {user ? (
                    <AccountMenu user={user}>
                        <button
                            type="button"
                            className="flex items-center gap-3 rounded-[12px] px-2 py-2.5 text-left hover:bg-surface"
                        >
                            <Avatar user={user} />
                            <span className="flex min-w-0 flex-col gap-0.5">
                                <span className="truncate text-base leading-[18px] font-semibold text-ink">
                                    {user.name}
                                </span>
                                <span className="text-sm leading-4 text-muted-foreground">
                                    {levelName(user.level)}
                                    {user.has_full_access && ' · Member'}
                                </span>
                            </span>
                        </button>
                    </AccountMenu>
                ) : (
                    <div className="flex flex-col gap-3 rounded-[16px] bg-surface p-4">
                        <div className="flex flex-col gap-1">
                            <span className="text-base font-bold text-ink">Save your progress</span>
                            <span className="text-sm text-muted-foreground">
                                Log in to keep scores, streaks and your place in every lesson.
                            </span>
                        </div>
                        <Button asChild variant="outline-ink" size="lg" className="rounded-[10px]">
                            <Link href="/login">Log in</Link>
                        </Button>
                    </div>
                )}
            </aside>

            <header className="flex items-center justify-between px-5 pt-4 lg:hidden">
                <Link href="/">
                    <Logo />
                </Link>
                {user ? (
                    <AccountMenu user={user}>
                        <button type="button" aria-label="Account">
                            <Avatar user={user} className="size-9" />
                        </button>
                    </AccountMenu>
                ) : (
                    <Button asChild variant="outline-ink" className="rounded-full px-4">
                        <Link href="/login">Log in</Link>
                    </Button>
                )}
            </header>

            <main className="mx-auto max-w-[1280px] px-5 pt-6 pb-32 lg:px-14 lg:pt-10 lg:pb-14">{children}</main>

            <nav
                aria-label="Main"
                className="fixed inset-x-0 bottom-4 z-40 mx-auto flex w-fit items-center gap-1 rounded-full border border-line bg-white/95 px-3 py-2 shadow-[0_8px_30px_rgb(0_0_0/0.12)] backdrop-blur lg:hidden"
            >
                {TABS.map((tab) => {
                    // The sidebar's topic list is desktop-only, so here a topic's page belongs to the Topics tab.
                    const active =
                        section === tab.section || (tab.section === 'topics' && section?.startsWith('topic:'));

                    return (
                        <Link
                            key={tab.label}
                            href={tab.href}
                            aria-current={active ? 'page' : undefined}
                            className="flex w-[84px] flex-col items-center gap-1"
                        >
                            <span
                                className={cn(
                                    'flex h-7 w-11 items-center justify-center rounded-full',
                                    active ? 'bg-ink text-primary' : 'text-muted-foreground',
                                )}
                            >
                                <tab.icon className="size-[18px]" strokeWidth={2} />
                            </span>
                            <span
                                className={cn('text-xs font-semibold', active ? 'text-ink' : 'text-muted-foreground')}
                            >
                                {tab.label}
                            </span>
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
}
