/**
 * A labelled text field with an underline and a status tick: BimaEndorse's interactive.input
 * (Figma 874:83506). Focused or filled, it takes a faint violet wash and a violet underline; on an
 * error both turn red and the message shows right-aligned beneath. Once there's text a clear button
 * appears and the icons step down a size, as in the design. The line under the field is always
 * there, so a message never moves what follows.
 *
 * Usage:
 *   <TextField label="Email Address" required type="email" value={email} onChange={setEmail}
 *     status={valid ? 'valid' : 'idle'} hint="Use the work email your account was set up with" />
 */
import { useId, useRef, useState, type AnimationEvent } from 'react';
import clsx from 'clsx';
import { FieldSuffix } from './FieldSuffix';
import styles from './TextField.module.css';
import type { TextFieldLabels, TextFieldProps } from './types';

// clear is named after the field, so two fields' buttons don't both read "Clear"
const labelsFor = (label: string): Required<TextFieldLabels> => ({
  clear: `Clear ${label}`,
  show: 'Show password',
  hide: 'Hide password',
});

export function TextField({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  placeholder,
  status = 'idle',
  message,
  hint,
  name,
  id,
  autoComplete,
  disabled = false,
  onBlur,
  onAutofillChange,
  labels,
  className,
}: TextFieldProps) {
  const uid = useId();
  const inputId = id ?? `${uid}input`;
  const hintId = `${uid}hint`;
  const messageId = `${uid}message`;
  const input = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const [autofilled, setAutofilled] = useState(false);
  const filled = value.length > 0 || autofilled;
  const error = status === 'error';
  const password = type === 'password';

  // the module's no-op animations mark the browser filling the field in, and the change after
  const onAnimationStart = (e: AnimationEvent<HTMLInputElement>) => {
    const on = e.animationName === styles.autofillStart;
    if (!on && e.animationName !== styles.autofillEnd) return;
    setAutofilled(on);
    onAutofillChange?.(on);
  };

  return (
    <div className={clsx('flex w-full flex-col', className)}>
      <label
        htmlFor={inputId}
        className="flex items-center px-2 py-3 text-sm font-medium leading-none text-side-ink"
      >
        {label}
        {required && (
          <span aria-hidden className="text-side-error-ink">
            *
          </span>
        )}
      </label>
      <div
        className={clsx(
          'flex items-center gap-1 border-b-hairline p-3 transition-[background-color,border-color,box-shadow] duration-150',
          error
            ? 'border-side-alert bg-side-alert/2'
            : filled || focused
              ? 'border-side-cta bg-side-cta/2'
              : 'border-side-divider',
          focused && (error ? styles.focusError : styles.focus),
        )}
      >
        <input
          ref={input}
          id={inputId}
          name={name}
          type={password && shown ? 'text' : type}
          value={value}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          required={required}
          aria-invalid={error || undefined}
          aria-describedby={
            clsx(hint && hintId, message && messageId) || undefined
          }
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          onAnimationStart={onAnimationStart}
          className={clsx(
            styles.input,
            // h-4.5 holds the design's 18px line: left alone, Chrome sizes the box to the font's 19.5px
            'h-4.5 min-w-0 flex-1 border-none bg-transparent p-0 text-xl font-medium leading-none outline-none placeholder:text-side-faint/48',
            error ? 'text-side-ink' : 'text-side-cta',
          )}
        />
        {hint && (
          <span id={hintId} className="sr-only">
            {hint}
          </span>
        )}
        <FieldSuffix
          filled={filled}
          status={status}
          hint={hint}
          password={password}
          shown={shown}
          disabled={disabled}
          labels={{ ...labelsFor(label), ...labels }}
          onClear={() => {
            onChange('');
            input.current?.focus();
          }}
          onToggleShown={() => setShown((s) => !s)}
        />
      </div>
      <p
        id={messageId}
        aria-live="polite"
        className={clsx(
          'flex h-7 items-center justify-end p-2 text-xs font-medium leading-none tracking-[0.01em]',
          error ? 'text-side-error-ink' : 'text-side-muted',
        )}
      >
        {message}
      </p>
    </div>
  );
}
