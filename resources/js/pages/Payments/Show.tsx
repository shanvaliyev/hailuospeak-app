import { Link, usePoll } from '@inertiajs/react';
import { ArrowRight, LoaderCircle } from 'lucide-react';

import { Conch } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';

interface Props {
    plan_name: string;
    paid: boolean;
    access_expires_at: string | null;
    continue_url: string;
}

/** Alipay tells the server about the payment a moment after it sends the buyer back, so keep asking. */
function Waiting() {
    usePoll(3000);

    return (
        <>
            <span className="flex size-20 items-center justify-center rounded-[24px] bg-surface text-ink">
                <LoaderCircle className="size-9 animate-spin" />
            </span>
            <div className="flex flex-col gap-2.5">
                <h1 className="font-display text-[32px] leading-9 font-black tracking-tight text-ink">
                    Waiting for Alipay
                </h1>
                <p className="text-md text-muted-foreground">
                    This page updates by itself once Alipay confirms your payment. It usually takes a few seconds.
                </p>
            </div>
            <Button asChild variant="outline-ink" size="xl">
                <Link href="/pricing">Back to plans</Link>
            </Button>
        </>
    );
}

export default function PaymentShow({ plan_name, paid, access_expires_at, continue_url }: Props) {
    // The server builds an absolute URL; only its path is ours to follow.
    const next = new URL(continue_url, window.location.href);

    return (
        <div className="mx-auto flex max-w-[480px] flex-col items-center gap-6 py-10 text-center">
            {paid ? (
                <>
                    <span className="flex size-20 -rotate-[8deg] items-center justify-center rounded-[24px] border-[3px] border-ink bg-primary text-ink shadow-hard">
                        <Conch className="size-14" />
                    </span>
                    <div className="flex flex-col gap-2.5">
                        <h1 className="font-display text-[36px] leading-10 font-black tracking-tight text-ink">
                            You're in.
                        </h1>
                        <p className="text-md text-muted-foreground">
                            <span lang="zh-CN">{plan_name}</span> is active
                            {access_expires_at &&
                                `, and every lesson is open until ${formatDate(access_expires_at, { day: 'numeric', month: 'long', year: 'numeric' })}`}
                            .
                        </p>
                    </div>
                    <Button asChild variant="hard" size="xl">
                        <Link href={next.pathname + next.search}>
                            Keep echoing
                            <ArrowRight strokeWidth={2.5} />
                        </Link>
                    </Button>
                </>
            ) : (
                <Waiting />
            )}
        </div>
    );
}
