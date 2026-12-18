import type { ButtonHTMLAttributes, ComponentType } from 'react';

/** Peetal's four button styles: Fill (the page's main action, once), Stroke (its alternate, at most twice),
    Ghost (anything else) and Link (text only). */
export type ButtonVariant = 'fill' | 'stroke' | 'ghost' | 'link';

/** Peetal's colours. `white` is for buttons sitting on a dark surface. */
export type ButtonIntent =
  'primary' | 'secondary' | 'white' | 'success' | 'error' | 'info' | 'caution';

/** XSmall 28 · Small 32 · Medium 38 · Large 48 · XLarge 58 (px tall) */
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

/** Any icon component that takes a pixel size, e.g. a lucide-react icon. The button sizes it. */
export type ButtonIcon = ComponentType<{
  size?: number | string;
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
}>;

export interface ActionButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'type'
> {
  variant?: ButtonVariant;
  intent?: ButtonIntent;
  size?: ButtonSize;
  /** icon before the label */
  leadingIcon?: ButtonIcon;
  /** icon after the label */
  trailingIcon?: ButtonIcon;
  /** icon-only button: give it an aria-label */
  icon?: ButtonIcon;
  /** working: the label hides (the button keeps its width) and a spinner shows; clicks are ignored */
  loading?: boolean;
  /** hug: as wide as its content · gap: fills its container, icon and label pushed to opposite ends */
  fit?: 'hug' | 'gap';
  type?: 'button' | 'submit' | 'reset';
}
