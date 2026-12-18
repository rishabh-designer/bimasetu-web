import type {
  ButtonIntent,
  ButtonSize,
  ButtonVariant,
} from '../../components/ActionButton';
import type { ButtonVariant as OldVariant } from '../../components/Button';

export const SIZE_ROWS: { size: ButtonSize; name: string; px: number }[] = [
  { size: 'xs', name: 'XSmall', px: 28 },
  { size: 'sm', name: 'Small', px: 32 },
  { size: 'md', name: 'Medium', px: 38 },
  { size: 'lg', name: 'Large', px: 48 },
  { size: 'xl', name: 'XLarge', px: 58 },
];

export const VARIANT_ROWS: {
  variant: ButtonVariant;
  name: string;
  use: string;
}[] = [
  { variant: 'fill', name: 'Fill', use: 'The main action - once a page' },
  {
    variant: 'stroke',
    name: 'Stroke',
    use: 'Beside a Fill, the alternate - at most twice',
  },
  { variant: 'ghost', name: 'Ghost', use: 'Any other action' },
  { variant: 'link', name: 'Link', use: 'Text-only, inline or beside a Fill' },
];

/** a pinned state for the gallery: data-look pins hover / focus, the rest are props */
export const STATE_COLUMNS = [
  { name: 'Default', props: {} },
  { name: 'Hover', props: { 'data-look': 'hover' } },
  { name: 'Focus', props: { 'data-look': 'focus' } },
  { name: 'Disabled', props: { disabled: true } },
  { name: 'Loading', props: { loading: true } },
] as const;

export const INTENT_ROWS: {
  intent: ButtonIntent;
  name: string;
  derived: boolean;
}[] = [
  { intent: 'primary', name: 'Primary', derived: false },
  { intent: 'secondary', name: 'Secondary', derived: true },
  { intent: 'success', name: 'Success', derived: true },
  { intent: 'error', name: 'Error', derived: true },
  { intent: 'info', name: 'Info', derived: true },
];

/** today's Button variants, how often each is used, and what each would become */
export const MAPPING_ROWS: {
  old: OldVariant;
  uses: number;
  next: ButtonVariant;
}[] = [
  { old: 'secondary-neutral', uses: 114, next: 'ghost' },
  { old: 'secondary', uses: 19, next: 'stroke' },
  { old: 'link-neutral', uses: 18, next: 'link' },
  { old: 'tertiary-neutral', uses: 16, next: 'ghost' },
  { old: 'primary', uses: 12, next: 'fill' },
  { old: 'tertiary', uses: 6, next: 'ghost' },
  { old: 'link', uses: 5, next: 'link' },
  { old: 'fill', uses: 1, next: 'fill' },
];
