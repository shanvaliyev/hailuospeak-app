import { useId } from 'react';

const SHELL =
    'M26.64,0 C27.86,6.97 26.29,14.97 21.62,21.62 C16.95,28.27 9.18,33.46 0,35.07 C-9.18,36.68 -19.7,34.6 -28.45,28.45 C-37.2,22.3 -44.05,12.09 -46.17,0 C-48.29,-12.09 -45.55,-25.94 -37.46,-37.46 C-29.37,-48.98 -15.91,-57.99 0,-60.77 C15.91,-63.55 34.14,-59.96 49.31,-49.31 C64.48,-38.66 76.33,-20.94 80,0';

/** The app icon: a conch on the shoreline. */
export function LogoMark({ className }: { className?: string }) {
    const id = useId();

    return (
        <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
            <defs>
                <clipPath id={`${id}clip`}>
                    <rect width="200" height="200" rx="45" />
                </clipPath>
                <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#2C7FD6" />
                    <stop offset="1" stopColor="#72CDEF" />
                </linearGradient>
                <linearGradient id={`${id}sand`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#F9D6DF" />
                    <stop offset="1" stopColor="#EBA8C0" />
                </linearGradient>
                <radialGradient id={`${id}shell`} cx="0.4" cy="0.35" r="0.75">
                    <stop offset="0" stopColor="#FFFDFA" />
                    <stop offset="0.6" stopColor="#FBE8E4" />
                    <stop offset="1" stopColor="#E4B7B4" />
                </radialGradient>
            </defs>
            <g clipPath={`url(#${id}clip)`}>
                <rect width="200" height="200" fill={`url(#${id}sky)`} />
                <path d="M0,118 Q50,104 100,116 T200,112 L200,200 L0,200 Z" fill={`url(#${id}sand)`} />
                <path d="M0,118 Q50,104 100,116 T200,112" fill="none" stroke="#FFFFFFE6" strokeWidth="3.5" />
            </g>
            <ellipse cx="102" cy="161" rx="40" ry="5" fill="#B0607E" opacity="0.28" />
            <g transform="translate(104 122) rotate(-8) scale(0.78) translate(-16 13)">
                <path d={`${SHELL} C70,8 40,6 26.64,0 Z`} fill={`url(#${id}shell)`} />
                <path
                    transform="scale(0.333)"
                    d={SHELL}
                    fill="none"
                    stroke="#C4919A"
                    strokeWidth="9"
                    strokeLinecap="round"
                />
                <path
                    transform="scale(0.111)"
                    d={SHELL}
                    fill="none"
                    stroke="#C4919A"
                    strokeWidth="27"
                    strokeLinecap="round"
                />
                <path
                    d="M-42.48,0 C-44.43,-11.12 -41.91,-23.86 -34.46,-34.46 C-27.02,-45.06 -14.64,-53.35 0,-55.91 C14.64,-58.47 31.41,-55.16 45.37,-45.37"
                    fill="none"
                    stroke="#FFFFFFBF"
                    strokeWidth="4"
                    strokeLinecap="round"
                />
            </g>
        </svg>
    );
}

export function Logo({ className }: { className?: string }) {
    return (
        <span className={`flex items-center gap-2.5 ${className ?? ''}`}>
            <LogoMark className="size-9 shrink-0" />
            <span className="font-display text-[20px] leading-6 font-black tracking-tight">hailuospeak</span>
        </span>
    );
}

/** The conch spiral the design uses for streaks, stickers and celebrations. */
export function Conch({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
            <path
                d="M16 16 a2 2 0 0 1 2 2 a4 4 0 0 1 -4 4 a6 6 0 0 1 -6 -6 a8 8 0 0 1 8 -8 a10 10 0 0 1 10 10 a12 12 0 0 1 -12 12"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
            />
        </svg>
    );
}
