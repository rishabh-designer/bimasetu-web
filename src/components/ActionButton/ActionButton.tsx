import clsx from 'clsx';
import { forwardRef, type CSSProperties } from 'react';
import ButtonSpinner from './ButtonSpinner';
import {
  BASE,
  DISABLED,
  FRAME,
  LINK_SIZES,
  LOADING,
  LOOKS,
  SIZES,
  readIntentStyle,
} from './tokens';
import type { ActionButtonProps } from './types';

/** Peetal DSL's action button (Figma 3737:13064): Fill / Stroke / Ghost / Link, six intents, five sizes,
    squircle corners, a glow on hover, an inside ring on keyboard focus, a spinner while it works.

    <ActionButton variant="fill" size="sm" leadingIcon={Plus}>New opportunity</ActionButton>
    <ActionButton variant="ghost" icon={X} aria-label="Close" />
    <ActionButton variant="stroke" loading={saving}>Save</ActionButton> */
const ActionButton = forwardRef<HTMLButtonElement, ActionButtonProps>(
  function ActionButton(
    {
      variant = 'fill',
      intent = 'primary',
      size = 'md',
      leadingIcon: Leading,
      trailingIcon: Trailing,
      icon: IconOnly,
      loading = false,
      fit = 'hug',
      disabled,
      type = 'button',
      onClick,
      className,
      style,
      children,
      ...rest
    },
    ref,
  ) {
    const metrics = variant === 'link' ? LINK_SIZES[size] : SIZES[size];
    const look = disabled
      ? DISABLED[variant]
      : loading
        ? LOADING[variant]
        : LOOKS[variant];
    const iconProps = {
      size: metrics.icon,
      'aria-hidden': true,
      className: 'shrink-0',
    } as const;
    return (
      <button
        ref={ref}
        // a working button can't submit its form a second time
        type={loading ? 'button' : type}
        disabled={disabled}
        aria-busy={loading || undefined}
        aria-disabled={loading || undefined}
        onClick={loading ? undefined : onClick}
        style={
          {
            ...readIntentStyle(intent),
            '--r': `${metrics.radius}px`,
            '--r-flat': `${metrics.flatRadius}px`,
            ...style,
          } as CSSProperties
        }
        className={clsx(
          BASE,
          FRAME[variant],
          metrics.box,
          look,
          fit === 'gap' && 'w-full justify-between',
          className,
        )}
        {...rest}
      >
        {IconOnly ? (
          <IconOnly {...iconProps} />
        ) : (
          <>
            {Leading && <Leading {...iconProps} />}
            {children}
            {Trailing && <Trailing {...iconProps} />}
          </>
        )}
        {loading && !disabled && (
          <span className="absolute inset-0 grid place-items-center">
            <ButtonSpinner size={metrics.icon} />
          </span>
        )}
      </button>
    );
  },
);

export default ActionButton;
