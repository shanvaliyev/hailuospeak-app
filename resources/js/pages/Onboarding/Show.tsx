import { useForm } from '@inertiajs/react';
import { ArrowRight, Check } from 'lucide-react';

import { Logo } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LEVELS } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Level } from '@/types';

const QUESTION = 'font-display font-black tracking-tight text-ink';

export default function OnboardingShow() {
    const form = useForm<{ name: string; level: Level }>({ name: '', level: 'intermediate' });

    return (
        <div className="mx-auto flex min-h-svh max-w-[520px] flex-col gap-8 px-5 py-6 sm:justify-center sm:py-14">
            <Logo />
            <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                You're in · two questions, ten seconds
            </span>

            <form
                className="flex grow flex-col gap-8 sm:grow-0"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.transform((data) => ({ ...data, name: data.name.trim() }));
                    form.post('/onboarding');
                }}
            >
                <div className="flex flex-col gap-3">
                    <h1 className={cn(QUESTION, 'text-[30px] leading-9 sm:text-[36px] sm:leading-[42px]')}>
                        <label htmlFor="name">What should we call you?</label>
                    </h1>
                    <Input
                        id="name"
                        value={form.data.name}
                        onChange={(event) => form.setData('name', event.target.value)}
                        maxLength={40}
                        autoComplete="nickname"
                        placeholder="Your name or a nickname"
                        aria-invalid={form.errors.name ? true : undefined}
                        className="h-14 rounded-[18px] border-line px-5 text-[18px] md:text-[18px]"
                    />
                    {form.errors.name && <p className="text-sm font-medium text-destructive">{form.errors.name}</p>}
                </div>

                <header className="flex flex-col gap-3">
                    <h2 id="level" className={cn(QUESTION, 'text-[24px] leading-8 sm:text-[28px] sm:leading-9')}>
                        How's your English right now?
                    </h2>
                    <p className="text-md text-muted-foreground">
                        Be honest. We use it to pick your first lesson, and you can change it any time.
                    </p>
                </header>
                <div role="radiogroup" aria-labelledby="level" className="flex flex-col gap-3">
                    {LEVELS.map((option) => {
                        const chosen = form.data.level === option.value;

                        return (
                            <button
                                key={option.value}
                                type="button"
                                role="radio"
                                aria-checked={chosen}
                                onClick={() => form.setData('level', option.value)}
                                className={cn(
                                    'flex items-center gap-3 rounded-[18px] border px-5 py-4 text-left transition-colors',
                                    chosen
                                        ? 'border-2 border-ink bg-primary-soft shadow-hard-sm'
                                        : 'border-line hover:border-ink',
                                )}
                            >
                                <span className="flex grow flex-col gap-1">
                                    <span className="font-display text-[18px] leading-6 font-bold text-ink">
                                        {option.label}
                                    </span>
                                    <span className="text-sm text-muted-foreground">{option.example}</span>
                                </span>
                                <span
                                    className={cn(
                                        'shrink-0 rounded-[6px] px-2 py-1 text-xs font-bold tracking-[0.06em]',
                                        chosen ? 'bg-primary text-white' : 'bg-surface text-ink',
                                    )}
                                >
                                    {option.range}
                                </span>
                                <span
                                    className={cn(
                                        'flex size-6 shrink-0 items-center justify-center rounded-full',
                                        chosen ? 'bg-ink text-primary' : 'invisible',
                                    )}
                                >
                                    <Check className="size-3.5" strokeWidth={3} />
                                </span>
                            </button>
                        );
                    })}
                </div>
                {form.errors.level && <p className="text-sm font-medium text-destructive">{form.errors.level}</p>}

                <div className="mt-auto flex flex-col gap-3">
                    <Button type="submit" variant="hard" size="xl" className="h-14 w-full" disabled={form.processing}>
                        Start my first echo
                        <ArrowRight strokeWidth={2.5} />
                    </Button>
                    <p className="text-center text-sm text-muted-foreground">
                        A lesson takes about 5 minutes. Your streak starts today.
                    </p>
                </div>
            </form>
        </div>
    );
}
