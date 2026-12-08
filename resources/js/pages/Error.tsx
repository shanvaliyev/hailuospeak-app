import { Link } from '@inertiajs/react';

import { Logo } from '@/components/brand';
import { Button } from '@/components/ui/button';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

export default function Error({ error }: Props) {
    return (
        <div className="flex min-h-svh flex-col items-center justify-center gap-8 bg-white px-6 text-center">
            <Logo />
            <div className="flex flex-col items-center gap-3">
                <span className="-rotate-3 rounded-[12px] border-2 border-ink bg-primary px-4 py-1 font-display text-[40px] leading-[48px] font-black text-white shadow-hard">
                    {error.status}
                </span>
                <h1 className="font-display text-[28px] leading-9 font-black tracking-tight text-ink">
                    {error.status === 404 ? "That page isn't here." : 'Something went wrong.'}
                </h1>
                <p className="max-w-[420px] text-md text-muted-foreground">{error.message}</p>
            </div>
            <Button asChild variant="outline-ink" size="xl">
                <Link href="/">Back to home</Link>
            </Button>
        </div>
    );
}
