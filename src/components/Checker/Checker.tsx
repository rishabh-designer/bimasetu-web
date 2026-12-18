import type { MouseEvent } from 'react';

type CheckerProps = {
  checked?: boolean;
  indeterminate?: boolean;
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
  onClick?: (e: MouseEvent) => void;
  'aria-label'?: string;
};

export function Checker({
  checked,
  indeterminate,
  disabled,
  onChange,
  onClick,
  'aria-label': ariaLabel,
}: CheckerProps) {
  const filled = checked || indeterminate;
  return (
    <span
      role="checkbox"
      aria-checked={indeterminate ? 'mixed' : !!checked}
      aria-label={ariaLabel}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          onChange?.(!checked);
        }
      }}
      onClick={(e) => {
        if (disabled) return;
        e.stopPropagation();
        onClick?.(e);
        onChange?.(!checked);
      }}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 16,
        height: 16,
        borderRadius: 4,
        border: `0.5px solid ${filled ? '#4100CF' : '#4100CF'}`,
        background: filled ? '#4100CF' : 'white',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.4 : 1,
        flexShrink: 0,
        boxSizing: 'border-box',
        transition: 'background 0.1s, opacity 0.1s',
        outline: 'none',
      }}
      onFocus={(e) => {
        (e.currentTarget as HTMLElement).style.boxShadow = '0 0 0 2px #d1c6ff';
      }}
      onBlur={(e) => {
        (e.currentTarget as HTMLElement).style.boxShadow = 'none';
      }}
    >
      {checked && !indeterminate && (
        <svg
          width="16"
          height="16"
          viewBox="8 8 16 16"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden
        >
          <path
            d="M14.2288 19.6094C13.945 19.6095 13.6727 19.4967 13.4722 19.2958L11.1846 17.0091C10.9385 16.7629 10.9385 16.3637 11.1846 16.1175C11.4308 15.8714 11.83 15.8714 12.0762 16.1175L14.2288 18.2702L19.9238 12.5752C20.17 12.329 20.5692 12.329 20.8154 12.5752C21.0615 12.8214 21.0615 13.2205 20.8154 13.4668L14.9855 19.2958C14.7849 19.4967 14.5127 19.6095 14.2288 19.6094Z"
            fill="white"
          />
        </svg>
      )}
      {indeterminate && (
        <svg
          width="8"
          height="2"
          viewBox="0 0 8 2"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden
        >
          <rect width="8" height="2" rx="1" fill="white" />
        </svg>
      )}
    </span>
  );
}
