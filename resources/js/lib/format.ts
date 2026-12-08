import type { Difficulty, Level } from '@/types';

/** Every learner-facing date is a day in China, wherever the browser is. */
const TIME_ZONE = 'Asia/Shanghai';

export const DIFFICULTIES: Difficulty[] = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'];

export const LEVELS: { value: Level; label: string; example: string; range: string }[] = [
    { value: 'beginner', label: 'Just starting out', example: '"Hello, my name is Shan."', range: 'A1–A2' },
    {
        value: 'intermediate',
        label: 'I can get by',
        example: '"Could we push the meeting to Thursday?"',
        range: 'B1–B2',
    },
    {
        value: 'advanced',
        label: 'Pretty fluent, polishing',
        example: '"I\'d argue the data tells a different story."',
        range: 'C1–C2',
    },
];

export function levelName(level: Level | null): string {
    return { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' }[level ?? 'beginner'];
}

export function levelRange(levels: [Difficulty, Difficulty] | null): string | null {
    if (!levels) {
        return null;
    }

    const [easiest, hardest] = levels;

    return easiest === hardest ? easiest.toUpperCase() : `${easiest.toUpperCase()}–${hardest.toUpperCase()}`;
}

export function plural(count: number, noun: string): string {
    return `${count.toLocaleString('en')} ${noun}${count === 1 ? '' : 's'}`;
}

/** `75` becomes `1:15`. */
export function clock(seconds: number): string {
    return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

/** `22320` becomes `6h 12m`; anything under an hour reads `14m`. */
export function spokenTime(seconds: number): string {
    const minutes = Math.round(seconds / 60);
    if (minutes < 1) {
        return `${seconds}s`;
    }

    return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`;
}

function dayKey(date: Date): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(date);
}

export function daysAgo(timestamp: string): number {
    const day = (date: Date) => Date.parse(dayKey(date));

    return Math.round((day(new Date()) - day(new Date(timestamp))) / 86_400_000);
}

/** `today`, `yesterday`, `3 days ago`, then the date. */
export function relativeDay(timestamp: string): string {
    const days = daysAgo(timestamp);
    if (days <= 0) {
        return 'today';
    }
    if (days === 1) {
        return 'yesterday';
    }
    if (days < 7) {
        return `${days} days ago`;
    }

    return `on ${formatDate(timestamp, { day: 'numeric', month: 'short' })}`;
}

export function formatDate(timestamp: string | Date, options: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, ...options }).format(new Date(timestamp));
}

export function greeting(): string {
    const hour = Number(formatDate(new Date(), { hour: 'numeric', hourCycle: 'h23' }));
    if (hour < 5) {
        return 'Still up';
    }
    if (hour < 12) {
        return 'Good morning';
    }

    return hour < 18 ? 'Good afternoon' : 'Good evening';
}

export function yuan(cents: number): string {
    return cents % 100 === 0 ? `¥${cents / 100}` : `¥${(cents / 100).toFixed(2)}`;
}
