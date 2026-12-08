import { Link, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Clock } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';

import { Conch, Logo, LogoMark } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { clock } from '@/lib/format';

/** The server sends at most one code per number every 30 seconds. */
const RESEND_AFTER = 30;

const CONSENT =
    'I have read and agree to the Terms of Service and Privacy Policy, and to receive a one-time code by SMS.';

function PhoneStep() {
    const form = useForm({ phone_number: '', agreed: false });
    const [asking, setAsking] = useState(false);

    function send(agreed: boolean) {
        form.transform((data) => ({ ...data, agreed }));
        form.post('/login/codes', { onFinish: () => setAsking(false) });
    }

    function submit(event: FormEvent) {
        event.preventDefault();

        if (form.data.agreed) {
            send(true);
        } else {
            setAsking(true);
        }
    }

    return (
        <form onSubmit={submit} className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
                <span className="flex items-center gap-2 text-sm font-bold tracking-wide text-muted-foreground uppercase">
                    <span className="size-2 rounded-full border-[1.5px] border-ink bg-primary" />
                    Phone number only · no passwords
                </span>
                <h1 className="font-display text-[28px] leading-9 font-black tracking-tight text-ink sm:text-[32px]">
                    Log in or sign up
                </h1>
                <p className="text-md text-muted-foreground">
                    New here? Your number creates your account. Already echoing? Same door.
                </p>
            </div>

            <div className="flex flex-col gap-2">
                <label className="flex h-14 items-center rounded-[14px] border-2 border-ink bg-white px-4 focus-within:shadow-hard-sm">
                    <span className="border-r border-line pr-3 text-[18px] font-bold text-ink">+86</span>
                    <input
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        autoFocus
                        maxLength={11}
                        value={form.data.phone_number}
                        onChange={(event) => form.setData('phone_number', event.target.value.replace(/\D/g, ''))}
                        placeholder="Mobile number"
                        aria-label="Mobile number"
                        aria-invalid={form.errors.phone_number ? true : undefined}
                        className="h-full min-w-0 grow bg-transparent pl-3 text-[18px] font-semibold text-ink outline-none placeholder:font-medium placeholder:text-[#9a9a9a]"
                    />
                </label>
                {form.errors.phone_number && (
                    <p className="text-sm font-medium text-destructive">{form.errors.phone_number}</p>
                )}
            </div>

            <Button type="submit" variant="hard" size="xl" className="h-14 w-full" disabled={form.processing}>
                Send me the code
                <ArrowRight strokeWidth={2.5} />
            </Button>

            <label className="flex items-start gap-2.5 text-sm text-muted-foreground">
                <Checkbox
                    checked={form.data.agreed}
                    onCheckedChange={(checked) => form.setData('agreed', checked === true)}
                    className="mt-0.5 size-5 rounded-[6px] border-[1.5px] border-ink"
                />
                <span>{CONSENT}</span>
            </label>

            <Sheet open={asking} onOpenChange={setAsking}>
                <SheetContent
                    side="bottom"
                    showCloseButton={false}
                    className="mx-auto max-w-md gap-5 rounded-t-[28px] p-6 pb-8"
                >
                    <SheetHeader className="flex-row items-start gap-3 p-0">
                        <LogoMark className="size-11 shrink-0" />
                        <div className="flex flex-col gap-1.5">
                            <SheetTitle className="font-display text-[20px] leading-6 font-black text-ink">
                                One quick thing first
                            </SheetTitle>
                            <SheetDescription className="text-[14px] leading-5 text-muted-foreground">
                                To send your code we need your OK on the Terms of Service and Privacy Policy. Your
                                number is used to log you in and for nothing else.
                            </SheetDescription>
                        </div>
                    </SheetHeader>
                    <div className="flex flex-col gap-3">
                        <Button
                            type="button"
                            variant="hard"
                            size="xl"
                            className="h-14 w-full"
                            disabled={form.processing}
                            onClick={() => {
                                form.setData('agreed', true);
                                send(true);
                            }}
                        >
                            Agree and send my code
                            <ArrowRight strokeWidth={2.5} />
                        </Button>
                        <Button type="button" variant="ghost" size="lg" onClick={() => setAsking(false)}>
                            Not now
                        </Button>
                    </div>
                </SheetContent>
            </Sheet>
        </form>
    );
}

function CodeStep({ phoneNumber }: { phoneNumber: string }) {
    const localCode = usePage().flash.code;
    const form = useForm({ code: '' });
    const resend = useForm({ phone_number: phoneNumber, agreed: true });
    const [wait, setWait] = useState(RESEND_AFTER);

    useEffect(() => {
        if (wait <= 0) {
            return;
        }

        const timer = setTimeout(() => setWait(wait - 1), 1000);

        return () => clearTimeout(timer);
    }, [wait]);

    function verify(code: string) {
        form.transform(() => ({ code }));
        form.post('/login', { onError: () => form.setData('code', '') });
    }

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                verify(form.data.code);
            }}
            className="flex flex-col gap-6"
        >
            <div className="flex flex-col gap-3">
                <span className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
                    <ArrowLeft className="size-4" strokeWidth={2.5} />
                    +86 {phoneNumber.slice(0, 3)} •••• {phoneNumber.slice(-4)}
                    <Link href="/login/codes" method="delete" as="button" className="font-bold text-listen">
                        Change
                    </Link>
                </span>
                <h1 className="font-display text-[28px] leading-9 font-black tracking-tight text-ink sm:text-[32px]">
                    Check your texts
                </h1>
                <p className="text-md text-muted-foreground">
                    We sent a 6-digit code to your phone. Type it here, or paste it. It verifies on the last digit.
                </p>
            </div>

            <div className="flex flex-col gap-2">
                <InputOTP
                    maxLength={6}
                    autoFocus
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={form.data.code}
                    onChange={(code) => form.setData('code', code)}
                    onComplete={verify}
                    disabled={form.processing}
                    aria-label="6-digit code"
                    containerClassName="w-full"
                >
                    <InputOTPGroup className="w-full justify-between gap-2">
                        {Array.from({ length: 6 }, (_, index) => (
                            <InputOTPSlot
                                key={index}
                                index={index}
                                aria-invalid={form.errors.code ? true : undefined}
                                className="aspect-square h-auto w-full max-w-16 rounded-[14px] border border-line font-display text-[24px] font-black text-ink first:rounded-[14px] first:border last:rounded-[14px] data-[active=true]:border-2 data-[active=true]:border-ink data-[active=true]:ring-0"
                            />
                        ))}
                    </InputOTPGroup>
                </InputOTP>
                {form.errors.code && <p className="text-sm font-medium text-destructive">{form.errors.code}</p>}
                {resend.errors.phone_number && (
                    <p className="text-sm font-medium text-destructive">{resend.errors.phone_number}</p>
                )}
            </div>

            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="size-4" />
                {wait > 0 ? (
                    <span>Resend code in {clock(wait)}</span>
                ) : (
                    <button
                        type="button"
                        className="font-bold text-ink underline underline-offset-4"
                        disabled={resend.processing}
                        onClick={() => resend.post('/login/codes', { onFinish: () => setWait(RESEND_AFTER) })}
                    >
                        Resend code
                    </button>
                )}
            </div>

            <Button
                type="submit"
                variant="hard-ink"
                size="xl"
                className="h-14 w-full"
                disabled={form.processing || form.data.code.length < 6}
            >
                Verify and continue
                <ArrowRight strokeWidth={2.5} />
            </Button>

            {typeof localCode === 'string' && (
                <p className="rounded-[12px] border border-dashed border-ink px-4 py-3 text-sm text-ink">
                    Local development: no text was sent. Your code is{' '}
                    <span className="font-display text-base font-black tracking-wide">{localCode}</span>.
                </p>
            )}

            <p className="rounded-[12px] bg-primary-soft px-4 py-3 text-sm text-ink">
                Didn't get it after a minute? Check the number above, then tap Resend. Codes expire in 10 minutes.
            </p>
        </form>
    );
}

export default function Login({ phone_number }: { phone_number: string | null }) {
    return (
        <div className="flex min-h-svh flex-col lg:flex-row">
            <aside className="relative hidden w-[44%] shrink-0 flex-col justify-between overflow-hidden bg-primary p-14 lg:flex">
                <Link href="/">
                    <Logo className="text-white" />
                </Link>
                <div className="relative flex flex-col gap-6">
                    <h2 className="font-display text-[64px] leading-[70px] font-black tracking-[-0.03em] text-white">
                        Your voice, on repeat.
                    </h2>
                    <p className="max-w-[460px] text-[19px] leading-[27px] text-white/90">
                        Listen to a native sentence, echo it back, get told exactly which sound to fix. Ten minutes a
                        day.
                    </p>
                </div>
                <span />
                <Conch className="pointer-events-none absolute -right-10 -bottom-24 size-[320px] text-white/15" />
            </aside>

            <main className="flex grow flex-col px-5 py-6 lg:items-center lg:justify-center lg:p-14">
                <Link href="/" className="mb-10 self-start lg:hidden">
                    <Logo />
                </Link>
                <div className="w-full max-w-[420px] self-center">
                    {phone_number ? <CodeStep phoneNumber={phone_number} /> : <PhoneStep />}
                </div>
            </main>
        </div>
    );
}
