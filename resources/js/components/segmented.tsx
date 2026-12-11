import type { ReactNode } from 'react';

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { DIFFICULTIES } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Difficulty } from '@/types';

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

/** Picks any number of CEFR levels; none picked means all of them. */
export function LevelFilter({
    value,
    onChange,
    available = DIFFICULTIES,
    className,
}: {
    value: Difficulty[];
    onChange: (levels: Difficulty[]) => void;
    available?: Difficulty[];
    className?: string;
}) {
    return (
        <div className={cn('flex items-center gap-3', className)}>
            <span className="text-xs font-bold tracking-wide text-muted-foreground uppercase">Level</span>
            <div className={cn('flex items-center gap-0.5', GROUP)}>
                <button
                    type="button"
                    aria-pressed={value.length === 0}
                    onClick={() => onChange([])}
                    className={cn(
                        'h-8 rounded-[7px] px-3 text-sm font-semibold text-muted-foreground hover:text-ink',
                        value.length === 0 && 'bg-white text-ink shadow-sm',
                    )}
                >
                    All
                </button>
                <ToggleGroup
                    type="multiple"
                    value={value}
                    onValueChange={(levels) => onChange(levels as Difficulty[])}
                    spacing={0.5}
                    aria-label="Levels"
                >
                    {available.map((level) => (
                        <ToggleGroupItem
                            key={level}
                            value={level}
                            className="h-8 rounded-[7px] px-2.5 text-sm font-semibold text-muted-foreground uppercase hover:bg-transparent hover:text-ink data-[state=on]:bg-primary data-[state=on]:text-white"
                        >
                            {level}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
            </div>
        </div>
    );
}
