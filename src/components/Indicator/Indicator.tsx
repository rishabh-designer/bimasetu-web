import { Tooltip } from 'antd';
import clsx from 'clsx';
import type { IndicatorProps, IndicatorTone } from './types';

/** Figma 1770:69742 / BimaEndorse's Indicator: 6px padding, 8px squircle corners, a 0.5px line, 14px Medium.

    <Indicator tone="error">P1</Indicator> · <Indicator tone="muted" dot>Details Captured</Indicator> */
const TONES: Record<IndicatorTone, { box: string; text: string; dot: string }> =
  {
    // label/semantic/error on button/primary/fill/error/clicked, border/error-subtle
    error: {
      box: 'bg-[#F1000014] border-[#FFABAB]',
      text: 'text-side-error-ink',
      dot: 'bg-[#F10000]',
    },
    caution: {
      box: 'bg-[#FFCF0E1F] border-[#FFE890]',
      text: 'text-[#B38F0A]',
      dot: 'bg-[#FFCF0E]',
    },
    info: {
      box: 'bg-[#1869F414] border-[#B9D1FF]',
      text: 'text-[#1458D2]',
      dot: 'bg-[#1869F4]',
    },
    success: {
      box: 'bg-[#00B20014] border-[#A9EAA2]',
      text: 'text-[#007B00]',
      dot: 'bg-[#00B200]',
    },
    neutral: {
      box: 'bg-neutral-0 border-side-card',
      text: 'text-side-muted',
      dot: 'bg-side-muted',
    },
    // Endorse's brand and orange tints (IND.brand, IND.orange)
    brand: {
      box: 'bg-side-cta/8 border-side-focus',
      text: 'text-side-cta',
      dot: 'bg-side-cta',
    },
    orange: {
      box: 'bg-[#FF770014] border-[#FFD2A8]',
      text: 'text-[#A15C00]',
      dot: 'bg-side-accent',
    },
    // the Stage pill: interactive-input/action-item/fill/disabled, ink label and dot
    muted: {
      box: 'bg-side-faint/24 border-side-card',
      text: 'text-side-ink',
      dot: 'bg-side-ink',
    },
    // Waiting On (Figma 1770:70531): BK, Client, Insurer
    'brand-outline': {
      box: 'bg-neutral-0 border-side-focus',
      text: 'text-side-cta',
      dot: 'bg-side-cta',
    },
    'caution-outline': {
      box: 'bg-neutral-0 border-[#FFCF0E]',
      text: 'text-[#B38F0A]',
      dot: 'bg-[#FFCF0E]',
    },
    'orange-outline': {
      box: 'bg-neutral-0 border-[#FFD2A8]',
      text: 'text-side-accent',
      dot: 'bg-side-accent',
    },
  };

export default function Indicator({
  tone = 'neutral',
  dot,
  inkLabel,
  size = 'md',
  title,
  className,
  children,
}: IndicatorProps) {
  const look = TONES[tone];
  const pill = (
    <span
      style={{ '--r': '8px', '--r-flat': '5px' } as React.CSSProperties}
      className={clsx(
        'squircle inline-flex max-w-full shrink-0 items-center justify-start gap-1.5 whitespace-nowrap border-hairline border-solid p-1.5 font-medium leading-none',
        size === 'sm' ? 'text-xs' : 'text-sm',
        look.box,
        inkLabel ? 'text-side-ink' : look.text,
        className,
      )}
    >
      {dot && (
        <i
          aria-hidden
          className={clsx('size-1 shrink-0 rounded-full', look.dot)}
        />
      )}
      {children}
    </span>
  );
  return title ? <Tooltip title={title}>{pill}</Tooltip> : pill;
}
