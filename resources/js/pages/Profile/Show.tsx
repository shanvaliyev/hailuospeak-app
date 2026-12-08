import { Link, useForm, usePage } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';

import { Segmented } from '@/components/segmented';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LEVELS, formatDate, levelName } from '@/lib/format';
import type { Level } from '@/types';

interface Props {
    access_expires_at: string | null;
    member_since: string;
    free_lessons_used: number;
    free_lesson_limit: number;
}

const CARD = 'flex flex-col gap-5 rounded-[20px] border border-line p-6';
const CARD_TITLE = 'font-display text-[20px] leading-6 font-bold text-ink';

export default function ProfileShow({ access_expires_at, member_since, free_lessons_used, free_lesson_limit }: Props) {
    const { user } = usePage().props.auth;
    const form = useForm<{ name: string; level: Level | '' }>({ name: user?.name ?? '', level: user?.level ?? '' });

    if (!user) {
        return null;
    }

    return (
        <div className="mx-auto flex max-w-[640px] flex-col gap-8">
            <header className="flex flex-col gap-2">
                <h1 className="font-display text-[36px] leading-10 font-black tracking-tight text-ink sm:text-[48px] sm:leading-[52px]">
                    Profile
                </h1>
                <p className="text-md text-muted-foreground">
                    {user.phone_number} · echoing since {formatDate(member_since, { month: 'long', year: 'numeric' })}
                </p>
            </header>

            <form
                className={CARD}
                onSubmit={(event) => {
                    event.preventDefault();
                    form.transform((data) => ({ name: data.name.trim() || null, level: data.level || null }));
                    form.put('/profile', { preserveScroll: true });
                }}
            >
                <h2 className={CARD_TITLE}>About you</h2>
                <div className="flex flex-col gap-2">
                    <Label htmlFor="name">Name</Label>
                    <Input
                        id="name"
                        value={form.data.name}
                        onChange={(event) => form.setData('name', event.target.value)}
                        maxLength={40}
                        placeholder="What should we call you?"
                        aria-invalid={form.errors.name ? true : undefined}
                        className="h-11 rounded-[12px] text-base"
                    />
                    {form.errors.name && <p className="text-sm font-medium text-destructive">{form.errors.name}</p>}
                </div>
                <div className="flex flex-col gap-2">
                    <Label>Your English right now</Label>
                    <Segmented
                        label="Your level"
                        value={form.data.level}
                        onChange={(level) => form.setData('level', level)}
                        options={LEVELS.map((level) => ({ value: level.value, label: levelName(level.value) }))}
                        className="self-start"
                    />
                    {form.errors.level && <p className="text-sm font-medium text-destructive">{form.errors.level}</p>}
                </div>
                <Button
                    type="submit"
                    variant="hard"
                    size="xl"
                    className="self-start"
                    disabled={form.processing || !form.isDirty}
                >
                    Save changes
                </Button>
            </form>

            <section className={CARD}>
                <h2 className={CARD_TITLE}>Membership</h2>
                {user.is_admin ? (
                    <p className="text-base text-muted-foreground">You're an admin, so every lesson is open to you.</p>
                ) : access_expires_at ? (
                    <p className="text-base text-muted-foreground">
                        Every lesson is unlocked until{' '}
                        <span className="font-bold text-ink">
                            {formatDate(access_expires_at, { day: 'numeric', month: 'long', year: 'numeric' })}
                        </span>
                        . Nothing renews by itself.
                    </p>
                ) : (
                    <p className="text-base text-muted-foreground">
                        You've used{' '}
                        <span className="font-bold text-ink">
                            {free_lessons_used} of {free_lesson_limit}
                        </span>{' '}
                        free lessons. Those stay yours; a membership unlocks the rest.
                    </p>
                )}
                {!user.is_admin && (
                    <Button asChild variant="outline-ink" size="xl" className="self-start">
                        <Link href="/pricing">
                            {access_expires_at ? 'Add more time' : 'See membership plans'}
                            <ArrowRight strokeWidth={2.5} />
                        </Link>
                    </Button>
                )}
            </section>

            <div className="flex flex-wrap items-center gap-3">
                {user.is_admin && (
                    <Button asChild variant="outline" size="lg">
                        <Link href="/admin/lessons">Open admin</Link>
                    </Button>
                )}
                <Button asChild variant="ghost" size="lg" className="text-muted-foreground">
                    <Link href="/logout" method="post" as="button">
                        Log out
                    </Link>
                </Button>
            </div>
        </div>
    );
}
