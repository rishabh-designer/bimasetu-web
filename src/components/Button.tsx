import { forwardRef, type ReactNode } from 'react';
import ActionButton, {
  type ActionButtonProps,
  type ButtonSize as PeetalSize,
  type ButtonVariant as PeetalVariant,
} from './ActionButton';

/** The app's shared button. It draws Peetal DSL's action button (components/ActionButton) and keeps the
    names screens already use, so none of them needed changing. New code can use the Peetal names directly:

    <Button variant="fill">Save</Button> · <Button variant="ghost" size="sm" icon={<CloseOutlined />} /> */

/** The names screens used before Peetal; each now draws as the Peetal style beside it. */
type LegacyVariant =
  | 'primary'
  | 'secondary'
  | 'secondary-neutral'
  | 'tertiary'
  | 'tertiary-neutral'
  | 'link-neutral';

export type ButtonVariant = PeetalVariant | LegacyVariant;
/** 2xl was the 48px full-width login button: Peetal's Large */
export type ButtonSize = PeetalSize | '2xl';

export const PEETAL_VARIANT: Record<ButtonVariant, PeetalVariant> = {
  fill: 'fill',
  stroke: 'stroke',
  ghost: 'ghost',
  link: 'link',
  primary: 'fill',
  secondary: 'stroke',
  'secondary-neutral': 'ghost',
  tertiary: 'ghost',
  'tertiary-neutral': 'ghost',
  'link-neutral': 'link',
};

const PEETAL_SIZE: Record<ButtonSize, PeetalSize> = {
  xs: 'xs',
  sm: 'sm',
  md: 'md',
  lg: 'lg',
  xl: 'xl',
  '2xl': 'lg',
};

export interface ButtonProps extends Omit<
  ActionButtonProps,
  'variant' | 'size' | 'icon'
> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** an icon element you've sized yourself (e.g. <PlusOutlined />); alone, it makes an icon-only button */
  icon?: ReactNode;
  iconPosition?: 'left' | 'right';
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'fill',
    size = 'md',
    icon,
    iconPosition = 'left',
    children,
    ...rest
  },
  ref,
) {
  const iconNode = icon ? (
    <span aria-hidden className="inline-flex shrink-0">
      {icon}
    </span>
  ) : null;
  return (
    <ActionButton
      ref={ref}
      variant={PEETAL_VARIANT[variant]}
      size={PEETAL_SIZE[size]}
      {...rest}
    >
      {iconPosition === 'left' && iconNode}
      {children}
      {iconPosition === 'right' && iconNode}
    </ActionButton>
  );
});

export default Button;
