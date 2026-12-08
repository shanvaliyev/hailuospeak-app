import { useForm } from '@inertiajs/react';
import { ArrowRight, Check } from 'lucide-react';

import { Logo } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { LEVELS } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Level } from '@/types';

export default function OnboardingShow({ level }: { level: Level | null }) {
    const form = useForm({ level: level ?? 'intermediate' });

    return (
        <div className="mx-auto flex min-h-svh max-w-[520px] flex-col gap-8 px-5 py-6 sm:justify-center sm:py-14">
            <Logo />
            <header className="flex flex-col gap-3">
                <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                    You're in · one question, ten seconds
                </span>
                <h1 className="font-display text-[30px] leading-9 font-black tracking-tight text-ink sm:text-[36px] sm:leading-[42px]">
                    How's your English right now?
                </h1>
                <p className="text-md text-muted-foreground">
                    Be honest. We use it to pick your first lesson, and you can change it any time.
                </p>
            </header>

            <form
                className="flex grow flex-col gap-8 sm:grow-0"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.put('/onboarding');
                }}
            >
                <div role="radiogroup" aria-label="Your level" className="flex flex-col gap-3">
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
