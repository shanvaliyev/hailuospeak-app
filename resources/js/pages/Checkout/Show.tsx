import { Link } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { plural, yuan } from '@/lib/format';
import { INCLUDED, PLAN_COPY, type Plan } from '@/pages/Pricing/Show';

interface Props {
    plan: Plan;
    alipay: { gateway: string; fields: Record<string, string> } | null;
}

/**
 * Alipay reads the body's character set from the query string, so every signed field travels there
 * except the order itself.
 */
function alipayForm(gateway: string, fields: Record<string, string>) {
    const action = new URL(gateway);
    const { biz_content, ...rest } = fields;
    for (const [name, value] of Object.entries(rest)) {
        action.searchParams.set(name, value);
    }

    return { action: action.toString(), biz_content };
}

export default function CheckoutShow({ plan, alipay }: Props) {
    const form = alipay && alipayForm(alipay.gateway, alipay.fields);

    return (
        <div className="mx-auto flex max-w-[520px] flex-col gap-8">
            <Link
                href="/pricing"
                className="flex items-center gap-2 text-[14px] font-semibold text-muted-foreground hover:text-ink"
            >
                <ArrowLeft className="size-4" strokeWidth={2.5} />
                All plans
            </Link>

            <section className="flex flex-col gap-6 rounded-[24px] border-2 border-ink p-6 shadow-hard sm:p-8">
                <div className="flex flex-col gap-1.5">
                    <span className="text-sm font-bold tracking-wide text-muted-foreground uppercase">
                        Your order · <span lang="zh-CN">{plan.name}</span>
                    </span>
                    <h1 className="font-display text-[32px] leading-9 font-black tracking-tight text-ink">
                        {PLAN_COPY[plan.key].title} of hailuospeak
                    </h1>
                </div>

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

                <div className="flex items-baseline justify-between border-t border-line pt-5">
                    <span className="text-base font-semibold text-ink">{plural(plan.months, 'month')} of access</span>
                    <span className="font-display text-[32px] leading-9 font-black text-ink">
                        {yuan(plan.amount_cents)}
                    </span>
                </div>

                {form ? (
                    // A plain form: the browser has to leave for Alipay's cashier.
                    <form action={form.action} method="post" acceptCharset="UTF-8" className="flex flex-col gap-3">
                        <input type="hidden" name="biz_content" value={form.biz_content} />
                        <Button type="submit" variant="hard" size="xl" className="h-14 w-full">
                            Pay {yuan(plan.amount_cents)} with Alipay
                            <ArrowRight strokeWidth={2.5} />
                        </Button>
                        <p className="text-center text-sm text-muted-foreground">
                            You'll finish paying on Alipay. One payment, no subscription, nothing renews by itself.
                        </p>
                    </form>
                ) : (
                    <p className="rounded-[12px] bg-surface px-4 py-3 text-sm text-muted-foreground">
                        Payments aren't switched on yet, so this plan can't be bought right now. Please check back soon.
                    </p>
                )}
            </section>
        </div>
    );
}
