import { Link } from '@inertiajs/react';
import { ArrowRight, Check } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { formatDate, plural, yuan } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface Plan {
    key: 'monthly' | 'quarterly' | 'yearly';
    name: string;
    amount_cents: number;
    months: number;
}

interface Props {
    plans: Plan[];
    access_expires_at: string | null;
    free_lessons_used: number;
    free_lesson_limit: number;
}

export const PLAN_COPY: Record<Plan['key'], { title: string; tagline: string }> = {
    monthly: { title: 'One month', tagline: 'Try a month and find your rhythm.' },
    quarterly: { title: 'Three months', tagline: 'Long enough to make it a habit.' },
    yearly: { title: 'One year', tagline: 'A year to make English feel natural.' },
};

export const INCLUDED = [
    'Every lesson in every topic',
    'Word-by-word feedback on each echo',
    'Unlimited practice until your time runs out',
];

export default function PricingShow({ plans, access_expires_at, free_lessons_used, free_lesson_limit }: Props) {
    const monthly = plans.find((plan) => plan.key === 'monthly');

    return (
        <div className="flex flex-col gap-8">
            <header className="flex max-w-[640px] flex-col gap-2.5">
                <span className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">Membership</span>
                <h1 className="font-display text-[36px] leading-10 font-black tracking-tight text-ink sm:text-[48px] sm:leading-[52px]">
                    Unlock every lesson.
                </h1>
                <p className="text-md text-muted-foreground sm:leading-[26px]">
                    {access_expires_at
                        ? `Your membership runs until ${formatDate(access_expires_at, { day: 'numeric', month: 'long', year: 'numeric' })}. Buying again adds time on top.`
                        : `You've used ${free_lessons_used} of your ${free_lesson_limit} free lessons. Those stay yours; a membership opens the rest.`}
                </p>
            </header>

            <div className="grid gap-4 md:grid-cols-3">
                {plans.map((plan) => {
                    const best = plan.key === 'yearly';
                    const saving =
                        monthly && plan.months > 1
                            ? Math.round((1 - plan.amount_cents / (monthly.amount_cents * plan.months)) * 100)
                            : 0;

                    return (
                        <div
                            key={plan.key}
                            className={cn(
                                'flex flex-col gap-6 rounded-[20px] border p-6',
                                best ? 'border-2 border-ink bg-primary-soft shadow-hard' : 'border-line',
                            )}
                        >
                            <div className="flex flex-col gap-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-bold tracking-wide text-muted-foreground uppercase">
                                        {PLAN_COPY[plan.key].title} · <span lang="zh-CN">{plan.name}</span>
                                    </span>
                                    {saving > 0 && (
                                        <span
                                            className={cn(
                                                'rounded-[6px] px-2 py-1 text-xs font-bold',
                                                best ? '-rotate-2 bg-primary text-white' : 'bg-surface text-ink',
                                            )}
                                        >
                                            Save {saving}%
                                        </span>
                                    )}
                                </div>
                                <div className="flex items-baseline gap-2">
                                    <span className="font-display text-[44px] leading-[48px] font-black tracking-tight text-ink">
                                        {yuan(plan.amount_cents)}
                                    </span>
                                    {plan.months > 1 && (
                                        <span className="text-sm text-muted-foreground">
                                            about {yuan(Math.round(plan.amount_cents / plan.months / 100) * 100)} a
                                            month
                                        </span>
                                    )}
                                </div>
                                <p className="text-base text-muted-foreground">{PLAN_COPY[plan.key].tagline}</p>
                            </div>
                            <Button
                                asChild
                                variant={best ? 'hard' : 'outline-ink'}
                                size="xl"
                                className="mt-auto w-full"
                            >
                                <Link href={`/checkout/${plan.key}`}>
                                    Get {plural(plan.months, 'month')}
                                    <ArrowRight strokeWidth={2.5} />
                                </Link>
                            </Button>
                        </div>
                    );
                })}
            </div>

            <section className="flex flex-col gap-4 rounded-[20px] bg-surface p-6">
                <ul className="flex flex-col gap-2.5">
                    {INCLUDED.map((line) => (
                        <li key={line} className="flex items-center gap-3 text-base font-medium text-ink">
                            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-ink text-primary">
                                <Check className="size-3" strokeWidth={3.5} />
                            </span>
                            {line}
                        </li>
                    ))}
                </ul>
                <p className="text-sm text-muted-foreground">
                    Paid once with Alipay. It is not a subscription, and nothing renews by itself.
                </p>
            </section>
        </div>
    );
}
