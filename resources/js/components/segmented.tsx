import type { ReactNode } from 'react';

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

const GROUP = 'rounded-[10px] bg-surface p-1';
const ITEM =
    'h-8 rounded-[7px] px-3 text-sm font-semibold text-muted-foreground hover:bg-transparent hover:text-ink data-[state=on]:bg-white data-[state=on]:text-ink data-[state=on]:shadow-sm';

/** The design's segmented control: one choice is always on. */
export function Segmented<T extends string>({
    value,
    options,
    onChange,
    label,
    className,
}: {
    value: T;
    options: { value: T; label: ReactNode }[];
    onChange: (value: T) => void;
    label: string;
    className?: string;
}) {
    return (
        <ToggleGroup
            type="single"
            value={value}
            onValueChange={(next) => next && onChange(next as T)}
            spacing={0.5}
            aria-label={label}
            className={cn(GROUP, className)}
        >
            {options.map((option) => (
                <ToggleGroupItem key={option.value} value={option.value} className={ITEM}>
                    {option.label}
                </ToggleGroupItem>
            ))}
        </ToggleGroup>
    );
}

const CHIP =
    'flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-surface px-3.5 text-sm font-medium whitespace-nowrap text-ink transition-colors hover:bg-line aria-pressed:bg-ink aria-pressed:font-semibold aria-pressed:text-white';

/** A labelled row of chips that picks any number of options; none picked means all of them. */
export function FilterChips<T extends string | number>({
    label,
    options,
    value,
    onChange,
}: {
    label: string;
    options: { value: T; label: ReactNode; count?: number }[];
    value: T[];
    onChange: (value: T[]) => void;
}) {
    function toggle(option: T) {
        onChange(value.includes(option) ? value.filter((other) => other !== option) : [...value, option]);
    }

    return (
        <div role="group" aria-label={label} className="flex items-center gap-2">
            <span className="w-20 shrink-0 text-xs font-bold tracking-wide text-muted-foreground uppercase">
                {label}
            </span>
            <div className="-mr-5 flex min-w-0 gap-1.5 overflow-x-auto pr-5 [scrollbar-width:none] md:mr-0 md:flex-wrap md:pr-0">
                <button type="button" aria-pressed={value.length === 0} onClick={() => onChange([])} className={CHIP}>
                    All
                </button>
                {options.map((option) => (
                    <button
                        key={option.value}
                        type="button"
                        aria-pressed={value.includes(option.value)}
                        onClick={() => toggle(option.value)}
                        className={CHIP}
                    >
                        {option.label}
                        {option.count !== undefined && (
                            <span className="text-xs font-normal opacity-60">{option.count}</span>
                        )}
                    </button>
                ))}
            </div>
        </div>
    );
}
