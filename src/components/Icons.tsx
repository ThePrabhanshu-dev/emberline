import type { SVGProps } from 'react';
import type { EntityType } from '../game/types';

type IconProps = SVGProps<SVGSVGElement>;

const strokeProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
      <defs>
        <linearGradient id="emberline-logo-gradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe39a" />
          <stop offset="0.55" stopColor="#ffb35c" />
          <stop offset="1" stopColor="#ff6b6b" />
        </linearGradient>
      </defs>
      <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="12.5" fill="rgba(255,255,255,0.055)" stroke="rgba(255,255,255,0.2)" strokeWidth="1.2" />
      <path
        d="M20 6.5c6.2 6.6 10.2 11.3 10.2 17.3a10.2 10.2 0 0 1-20.4 0c0-3.5 1.6-6.3 4.2-9.2.5 2.6 1.8 4.1 3.7 4.8-.4-5.2.6-9.3 2.3-12.9Z"
        fill="url(#emberline-logo-gradient)"
      />
      <path
        d="M20 21c2.6 2.8 4.2 5.1 4.2 8a4.2 4.2 0 0 1-8.4 0c0-2 1-3.7 2.3-5.3.4 1.3 1 2 2.1 2.3-.2-1.8-.3-3.3-.2-5Z"
        fill="#fff4df"
      />
      <circle cx="8.6" cy="14" r="1.7" fill="#7fe7ff" />
      <path d="M6 21.5c1.6-1.9 3.4-2.2 5-1.2" fill="none" stroke="#7fe7ff" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
    </svg>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <svg {...strokeProps} {...props}>
      <path d="M4 12h15" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

export function ArrowLeftIcon(props: IconProps) {
  return (
    <svg {...strokeProps} {...props}>
      <path d="M20 12H5" />
      <path d="m11 6-6 6 6 6" />
    </svg>
  );
}

export function ArrowUpRightIcon(props: IconProps) {
  return (
    <svg {...strokeProps} {...props}>
      <path d="M7 17 17 7" />
      <path d="M8 7h9v9" />
    </svg>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M8 5.2c0-.8.9-1.3 1.6-.9l10 6.8c.6.4.6 1.4 0 1.8l-10 6.8c-.7.4-1.6-.1-1.6-.9V5.2Z" />
    </svg>
  );
}

export function PauseIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <rect x="6.5" y="5" width="4" height="14" rx="1.4" />
      <rect x="13.5" y="5" width="4" height="14" rx="1.4" />
    </svg>
  );
}

export function SoundOnIcon(props: IconProps) {
  return (
    <svg {...strokeProps} {...props}>
      <path d="M4 9.5v5h3.4l4.8 3.8V5.7L7.4 9.5H4Z" fill="currentColor" fillOpacity="0.16" />
      <path d="M15.8 9.2c1.3 1.6 1.3 4 0 5.6" />
      <path d="M18.7 6.4c2.8 3.1 2.8 8.1 0 11.2" />
    </svg>
  );
}

export function SoundOffIcon(props: IconProps) {
  return (
    <svg {...strokeProps} {...props}>
      <path d="M4 9.5v5h3.4l4.8 3.8V5.7L7.4 9.5H4Z" fill="currentColor" fillOpacity="0.16" />
      <path d="m16 9.5 5 5" />
      <path d="m21 9.5-5 5" />
    </svg>
  );
}

export function FlameIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12.9 2.3c.3 3 2.5 5 4.3 7.1 1.5 1.7 2.3 3.5 2.3 5.5a7.5 7.5 0 0 1-15 0c0-2.1.8-4.1 2.5-5.9.3 1.7 1 2.9 2.2 3.7-.4-3.6.5-7.1 3.7-10.4Z" />
      <path d="M12 12.2c2.2 2.3 3.5 4 3.5 6.1a3.5 3.5 0 0 1-7 0c0-1.7.8-3.2 2-4.5.2 1.1.7 1.8 1.5 2.1 0-1.3 0-2.5 0-3.7Z" fill="#fff4df" />
    </svg>
  );
}

export function HeartIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12 20.6C9 18.5 3 14.4 3 8.9 3 5.9 5.2 4 7.8 4c1.7 0 3.3.8 4.2 2.3C12.9 4.8 14.5 4 16.2 4 18.8 4 21 5.9 21 8.9c0 5.5-6 9.6-9 11.7Z" />
    </svg>
  );
}

export function LockIcon(props: IconProps) {
  return (
    <svg {...strokeProps} {...props}>
      <rect x="5" y="10.5" width="14" height="10" rx="2.4" />
      <path d="M8.3 10.5V8a3.7 3.7 0 0 1 7.4 0v2.5" />
      <circle cx="12" cy="15.5" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <svg {...strokeProps} {...props}>
      <path d="m5 12.5 4.4 4.3L19 6.8" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg {...strokeProps} {...props}>
      <path d="m6 6 12 12" />
      <path d="M18 6 6 18" />
    </svg>
  );
}

export function HelpIcon(props: IconProps) {
  return (
    <svg {...strokeProps} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.3a2.5 2.5 0 1 1 3.7 2.2c-.9.5-1.3 1.1-1.3 2" />
      <circle cx="12" cy="16.9" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="m14.5 5-7 7 7 7" />
    </svg>
  );
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="m9.5 5 7 7-7 7" />
    </svg>
  );
}

export function StarFourIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12 1.8c.7 5.9 4.3 9.5 10.2 10.2-5.9.7-9.5 4.3-10.2 10.2C11.3 16.3 7.7 12.7 1.8 12 7.7 11.3 11.3 7.7 12 1.8Z" />
    </svg>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <svg {...strokeProps} {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 1.8" />
    </svg>
  );
}

export function CompassIcon(props: IconProps) {
  return (
    <svg {...strokeProps} {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" fill="currentColor" fillOpacity="0.18" />
    </svg>
  );
}

export function SparkIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12 3c.5 4.6 3.4 7.5 8 8-4.6.5-7.5 3.4-8 8-.5-4.6-3.4-7.5-8-8 4.6-.5 7.5-3.4 8-8Z" />
    </svg>
  );
}

// ------------------------------------------------------------------ guide

export interface EntityMeta {
  name: string;
  tag: string;
  tone: 'good' | 'warm' | 'hazard' | 'trap' | 'solid';
  short: string;
  detail: string;
}

export const ENTITY_META: Record<EntityType, EntityMeta> = {
  prism: {
    name: 'Star Prism',
    tag: 'Collect',
    tone: 'good',
    short: '+50 × Flow · +1 spark',
    detail: 'Catch it in your lane to refill one spark and add a Flow link.',
  },
  mote: {
    name: 'Ember Mote',
    tag: 'Collect',
    tone: 'warm',
    short: '+10 × Flow',
    detail: 'A tiny drop of light. Small points, easy to chain.',
  },
  shade: {
    name: 'Shade',
    tag: 'Kindle',
    tone: 'hazard',
    short: '+75 × Flow when kindled',
    detail: 'KINDLE reaches ahead and turns it into light. Touching one costs an ember.',
  },
  drifter: {
    name: 'Drifter',
    tag: 'Kindle',
    tone: 'hazard',
    short: '+75 × Flow when kindled',
    detail: 'A wind-borne Shade. It sways, but it stays in its lane. KINDLE still reaches it.',
  },
  gate: {
    name: 'Gloom Gate',
    tag: 'Dodge',
    tone: 'solid',
    short: '+15 × Flow clean slip',
    detail: 'KINDLE cannot move it. Change lanes early and slip past for a Flow link.',
  },
  falseStar: {
    name: 'False Star',
    tag: 'Never pulse',
    tone: 'trap',
    short: 'Reflects KINDLE',
    detail: 'A mirror wrapped in light. KINDLE near it shatters your Flow and wastes the spark. Dodge it, or slip past for +25 × Flow.',
  },
};

export function EntityIcon({ type, className }: { type: EntityType; className?: string }) {
  const common = { viewBox: '0 0 40 40', className, 'aria-hidden': true } as const;

  switch (type) {
    case 'prism':
      return (
        <svg {...common}>
          <circle cx="20" cy="20" r="16" fill="rgba(127,231,255,0.16)" />
          <path d="M20 5 33 16 20 36 7 16Z" fill="#8cefff" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M20 5 7 16 20 18Z" fill="#fff" fillOpacity="0.42" />
          <path d="M20 5v31M7 16h26" stroke="#19486f" strokeOpacity="0.38" strokeWidth="1.1" />
          <path d="M31 6.5c.3 2 1.5 3.2 3.5 3.5-2 .3-3.2 1.5-3.5 3.5-.3-2-1.5-3.2-3.5-3.5 2-.3 3.2-1.5 3.5-3.5Z" fill="#fff" />
        </svg>
      );
    case 'mote':
      return (
        <svg {...common}>
          <circle cx="20" cy="20" r="14" fill="rgba(255,211,110,0.18)" />
          <path d="M20 5c.6 7.6 4.9 11.9 12.5 12.5C24.9 18.1 20.6 22.4 20 30c-.6-7.6-4.9-11.9-12.5-12.5C15.1 16.9 19.4 12.6 20 5Z" fill="#ffe08a" />
          <circle cx="20" cy="17.7" r="4.6" fill="#fff7df" />
        </svg>
      );
    case 'shade':
      return (
        <svg {...common}>
          <circle cx="20" cy="21" r="16" fill="rgba(122,92,255,0.18)" />
          <path d="M13 14c-3-4-2-8 3-7l3 5Z" fill="#4b2e8f" />
          <path d="M27 14c3-4 2-8-3-7l-3 5Z" fill="#4b2e8f" />
          <path d="M7.5 21c0-6 5-10.5 12.5-10.5S32.5 15 32.5 21c0 5-3 8-6.5 8.5-1 3-3.4 3.6-6 2.2-2.6 1.4-5 .8-6-2.2C10.5 29 7.5 26 7.5 21Z" fill="#32205f" stroke="#a58aff" strokeWidth="1.3" strokeOpacity="0.7" />
          <ellipse cx="16" cy="21" rx="2.5" ry="3.6" fill="#f3e8ff" transform="rotate(-12 16 21)" />
          <ellipse cx="24" cy="21" rx="2.5" ry="3.6" fill="#f3e8ff" transform="rotate(12 24 21)" />
          <circle cx="16.4" cy="21.4" r="1.2" fill="#1a0f38" />
          <circle cx="23.6" cy="21.4" r="1.2" fill="#1a0f38" />
          <path d="m17.6 27.2 1.5 2.4 1.4-2.4" fill="#f1e5ff" />
          <path d="m19.5 27.2 1.5 2.4 1.4-2.4" fill="#f1e5ff" />
        </svg>
      );
    case 'drifter':
      return (
        <svg {...common}>
          <circle cx="20" cy="21" r="16" fill="rgba(160,120,255,0.16)" />
          <path d="M15 14C8 6 2 9 5 17c1.5 4 6 5.5 10 3Z" fill="#b58cff" fillOpacity="0.42" stroke="#eadcff" strokeOpacity="0.55" strokeWidth="1" />
          <path d="M25 14c7-8 13-5 10 3-1.5 4-6 5.5-10 3Z" fill="#b58cff" fillOpacity="0.42" stroke="#eadcff" strokeOpacity="0.55" strokeWidth="1" />
          <path d="M11 21c0-5 4-9 9-9s9 4 9 9c0 4-2.5 6.5-5.2 7-.8 2.5-2.8 3-3.8 1.8-1 1.2-3 .7-3.8-1.8C13.5 27.5 11 25 11 21Z" fill="#35216b" stroke="#c9a8ff" strokeWidth="1.3" strokeOpacity="0.7" />
          <ellipse cx="17" cy="21" rx="2.1" ry="3.1" fill="#f3e8ff" transform="rotate(-12 17 21)" />
          <ellipse cx="23" cy="21" rx="2.1" ry="3.1" fill="#f3e8ff" transform="rotate(12 23 21)" />
          <circle cx="17.4" cy="21.4" r="1.05" fill="#1a0f38" />
          <circle cx="22.6" cy="21.4" r="1.05" fill="#1a0f38" />
        </svg>
      );
    case 'gate':
      return (
        <svg {...common}>
          <circle cx="20" cy="20" r="16" fill="rgba(255,93,126,0.15)" />
          <path d="M5 31 8 17 12 11 18 4 21 17 19 32Z" fill="#261646" stroke="#ff6c91" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M35 31 32 18 28 8 22 4 20 17 22 32Z" fill="#1b1038" stroke="#ff6c91" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M7 23h26v5H7Z" fill="#140b2c" stroke="#ff6c91" strokeWidth="1.2" />
          <path d="M12 25.5h16" stroke="#ff5d7e" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="12.5" cy="12.5" r="1.4" fill="#ffd9e2" />
          <circle cx="27.5" cy="12.5" r="1.4" fill="#ffd9e2" />
        </svg>
      );
    case 'falseStar':
      return (
        <svg {...common}>
          <circle cx="20" cy="20" r="16" fill="rgba(255,107,157,0.16)" />
          <path
            d="M20 3 22.5 14 29.2 10.8 26 17.5 37 20 26 22.5 29.2 29.2 22.5 26 20 37 17.5 26 10.8 29.2 14 22.5 3 20 14 17.5 10.8 10.8 17.5 14Z"
            fill="#ffd4e6"
            stroke="#fff"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <path d="M20 15 25 20 20 25 15 20Z" fill="#2a123f" />
          <circle cx="20" cy="20" r="1.8" fill="#ff5d8f" />
          <path d="m9 26 22-12" stroke="#ff4f82" strokeWidth="3.2" strokeLinecap="round" />
        </svg>
      );
    default:
      return null;
  }
}
