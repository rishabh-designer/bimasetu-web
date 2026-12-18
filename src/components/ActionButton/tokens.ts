import type { CSSProperties } from 'react';
import type { ButtonIntent, ButtonSize, ButtonVariant } from './types';

/* Peetal DSL · Action Buttons (Figma 2EDDHIZGAlRvGgPbX3x0a8, node 3737:13064).
   Colours reach the classes below as CSS variables, so one set of classes serves every intent. */

const NEUTRAL_EDGE = '#E6E8EA'; // border/subtle: the ghost button's edge and focus ring

/** Figma gives hover / focus / pressed colours for primary only; the other intents derive theirs the
    same way primary's relate to its base (darker on hover and focus, a pale tint for rings). */
const darken = (c: string, keep: number) =>
  `color-mix(in srgb, ${c} ${keep}%, black)`;
const tint = (c: string, amount: number) =>
  `color-mix(in srgb, ${c} ${amount}%, white)`;
const fade = (c: string, amount: number) =>
  `color-mix(in srgb, ${c} ${amount}%, transparent)`;

function deriveIntent(base: string, ink: string) {
  return {
    '--b-base': base,
    '--b-ink': ink,
    '--b-on': '#FFFFFF',
    '--b-hover': darken(base, 86),
    '--b-press': darken(base, 68),
    '--b-ring': tint(base, 12),
    '--b-edge': tint(base, 6),
    '--b-wash': fade(base, 8),
    '--b-glow-48': fade(base, 48),
    '--b-glow-24': fade(base, 24),
    '--b-glow-16': fade(base, 16),
    '--b-fill-edge': base,
    '--b-stroke-edge': base,
    '--b-stroke-bg': '#FFFFFF',
    '--b-ghost-edge': NEUTRAL_EDGE,
    '--b-ghost-ring': NEUTRAL_EDGE,
    '--b-ghost-hover': '#FFFFFF',
  };
}

const INTENT_VARS: Record<ButtonIntent, Record<string, string>> = {
  // primary: Figma's exact tokens (button/primary/fill|stroke/primary/*)
  primary: {
    ...deriveIntent('#4100CF', '#4100CF'),
    '--b-hover': '#3800B4',
    '--b-press': '#2C0091',
    '--b-ring': '#E8E2FF',
    '--b-edge': '#F4F1FF',
    '--b-wash': '#4100CF14',
    '--b-glow-48': '#4100CF7A',
    '--b-glow-24': '#4100CF3D',
    '--b-glow-16': '#4100CF29',
  },
  secondary: deriveIntent('#FF7700', '#FF7700'), // brand-secondary
  success: deriveIntent('#00B200', '#007B00'), // semantic/success, label/semantic/success
  error: deriveIntent('#F10000', '#CF0000'),
  info: deriveIntent('#1869F4', '#1458D2'),
  caution: deriveIntent('#F59E0B', '#B45309'),
  // on a dark surface: fill is a white chip with dark text, stroke and ghost are white text
  white: {
    ...deriveIntent('#FFFFFF', '#FFFFFF'),
    '--b-on': '#1C1D1F',
    '--b-hover': '#F4F5F6',
    '--b-press': '#E6E8EA',
    '--b-ring': '#FFFFFF52',
    '--b-edge': '#FFFFFF',
    '--b-wash': '#FFFFFF14',
    '--b-fill-edge': NEUTRAL_EDGE,
    '--b-stroke-edge': NEUTRAL_EDGE,
    '--b-stroke-bg': 'transparent',
    '--b-ghost-edge': 'transparent',
    '--b-ghost-ring': '#FFFFFF52',
    '--b-ghost-hover': '#FFFFFF14',
  },
};

export function readIntentStyle(intent: ButtonIntent): CSSProperties {
  return INTENT_VARS[intent] as CSSProperties;
}

interface SizeMetrics {
  /** height, padding, type size and icon gap */
  box: string;
  /** icon and spinner, px */
  icon: number;
  /** corner radius drawn as a squircle (Figma's 60% smoothing), and the plain radius used where
      the browser can't draw one (BimaNetra's fallback table) */
  radius: number;
  flatRadius: number;
}

export const SIZES: Record<ButtonSize, SizeMetrics> = {
  xs: {
    box: 'h-[28px] px-[10px] text-[12px] gap-2',
    icon: 12,
    radius: 8,
    flatRadius: 5,
  },
  sm: {
    box: 'h-[32px] px-[14px] text-[12px] gap-2',
    icon: 12,
    radius: 10,
    flatRadius: 6,
  },
  md: {
    box: 'h-[38px] px-[20px] text-[14px] gap-3',
    icon: 12,
    radius: 16,
    flatRadius: 10,
  },
  lg: {
    box: 'h-[48px] px-[28px] text-[16px] gap-4',
    icon: 16,
    radius: 16,
    flatRadius: 10,
  },
  xl: {
    box: 'h-[58px] px-[36px] text-[18px] gap-5',
    icon: 18,
    radius: 20,
    flatRadius: 12,
  },
};

/** Links have no box: type size, an icon the size of the text, 4px apart */
export const LINK_SIZES: Record<ButtonSize, SizeMetrics> = {
  xs: { box: 'text-[12px] gap-1', icon: 12, radius: 2, flatRadius: 2 },
  sm: { box: 'text-[12px] gap-1', icon: 12, radius: 2, flatRadius: 2 },
  md: { box: 'text-[14px] gap-1', icon: 14, radius: 2, flatRadius: 2 },
  lg: { box: 'text-[16px] gap-1', icon: 16, radius: 2, flatRadius: 2 },
  xl: { box: 'text-[18px] gap-1', icon: 18, radius: 2, flatRadius: 2 },
};

export const BASE =
  'squircle relative inline-flex shrink-0 cursor-pointer items-center justify-center whitespace-nowrap font-semibold leading-none outline-none transition-[background-color,border-color,box-shadow,color] duration-150 ease-out-quint motion-reduce:transition-none';

/** border widths, which never change with state */
export const FRAME: Record<ButtonVariant, string> = {
  fill: 'border-hairline border-solid',
  stroke: 'border-hairline border-solid',
  ghost: 'border-hairline border-solid',
  link: 'border-0 border-b border-solid p-0',
};

/** default → hover → keyboard focus (focus draws inside the edge: 4px, ghost 2px) */
export const LOOKS: Record<ButtonVariant, string> = {
  fill: 'bg-[color:var(--b-base)] border-[color:var(--b-fill-edge)] text-[color:var(--b-on)] is-hover:bg-[color:var(--b-hover)] is-hover:border-[color:var(--b-edge)] is-hover:shadow-[0_0_16px_var(--b-glow-48)] is-focus:bg-[color:var(--b-press)] is-focus:border-[color:var(--b-ring)] is-focus:shadow-[inset_0_0_0_4px_var(--b-ring)]',
  stroke:
    'bg-[color:var(--b-stroke-bg)] border-[color:var(--b-stroke-edge)] text-[color:var(--b-ink)] is-hover:border-[color:var(--b-edge)] is-hover:shadow-[0_0_16px_var(--b-glow-24)] is-focus:border-[color:var(--b-ring)] is-focus:shadow-[inset_0_0_0_4px_var(--b-ring)]',
  ghost:
    'bg-transparent border-[color:var(--b-ghost-edge)] text-[color:var(--b-ink)] is-hover:bg-[color:var(--b-ghost-hover)] is-hover:border-transparent is-hover:shadow-[0_0_16px_var(--b-glow-16)] is-focus:bg-transparent is-focus:border-[color:var(--b-ghost-ring)] is-focus:shadow-[inset_0_0_0_2px_var(--b-ghost-ring)]',
  link: 'bg-transparent border-transparent text-[color:var(--b-ink)] is-hover:text-[color:var(--b-hover)] is-hover:border-[color:var(--b-base)] is-focus:text-[color:var(--b-press)] is-focus:shadow-[0_0_0_4px_#E6E8EA]',
};

/** Figma's "pressed": a pale wash, the label hidden, the spinner in its place */
export const LOADING: Record<ButtonVariant, string> = {
  fill: 'cursor-progress bg-[color:var(--b-wash)] border-[color:var(--b-ring)] text-transparent',
  stroke:
    'cursor-progress bg-[color:var(--b-stroke-bg)] border-[color:var(--b-ring)] text-transparent',
  ghost: 'cursor-progress bg-transparent border-transparent text-transparent',
  link: 'cursor-progress bg-transparent border-transparent text-transparent',
};

/** the same grey for every intent */
export const DISABLED: Record<ButtonVariant, string> = {
  fill: 'cursor-not-allowed bg-side-faint/24 border-side-faint/56 text-side-faint/48',
  stroke:
    'cursor-not-allowed bg-side-faint/24 border-side-faint/56 text-side-faint/48',
  ghost:
    'cursor-not-allowed bg-side-faint/24 border-side-faint/56 text-side-faint/48',
  link: 'cursor-not-allowed bg-transparent border-transparent text-side-faint/48',
};
