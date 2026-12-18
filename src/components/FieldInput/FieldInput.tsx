import { useRef, type KeyboardEvent } from 'react';
import { ClearIcon, InfoIcon, StatusIcon, type FieldStatus } from './icons';
import styles from './FieldInput.module.css';

export interface FieldInputProps {
  /** Injected by antd Form.Item */
  value?: string;
  /** Injected by antd Form.Item */
  onChange?: (value: string) => void;
  /** Injected by antd Form.Item: '' | 'error' | 'warning' */
  status?: string;
  placeholder?: string;
  /** Fixed affix ("+91") — grey with a right divider */
  prefix?: string;
  type?: 'text' | 'email' | 'tel' | 'number';
  inputMode?: 'text' | 'numeric' | 'email' | 'tel';
  maxLength?: number;
  disabled?: boolean;
  clearable?: boolean;
  /** Tooltip shown on hover of the ⓘ icon */
  info?: string;
  name?: string;
  id?: string;
  'aria-label'?: string;
  onFocus?: () => void;
  onBlur?: () => void;
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
}

function antStatusToField(antStatus: string | undefined, hasValue: boolean): FieldStatus {
  if (antStatus === 'error') return 'error';
  if (antStatus === 'warning') return 'fuzzy';
  return hasValue ? 'userFilled' : 'empty';
}

/**
 * FieldInput — BimaNetra/BimaEndorse alphanumeric field.
 * Drop-in replacement for antd Input inside Form.Item.
 * Render: label is handled by Form.Item; this component renders only
 * the input wrapper + native input + suffix icons.
 */
export function FieldInput({
  value = '',
  onChange,
  status: antStatus,
  placeholder,
  prefix,
  type = 'text',
  inputMode,
  maxLength,
  disabled = false,
  clearable = false,
  info,
  name,
  id,
  'aria-label': ariaLabel,
  onFocus,
  onBlur,
  onKeyDown,
}: FieldInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const hasValue = value.length > 0;
  const fieldStatus = antStatusToField(antStatus, hasValue);

  return (
    <div
      className={styles.wrapper}
      data-status={fieldStatus}
      data-locked={disabled || undefined}
    >
      {prefix && (
        <span className={styles.prefix} aria-hidden>
          {prefix}
        </span>
      )}

      <input
        ref={inputRef}
        id={id}
        name={name}
        type={type}
        className={styles.input}
        aria-label={ariaLabel}
        aria-invalid={fieldStatus === 'error' || undefined}
        data-empty={!hasValue || undefined}
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        inputMode={inputMode === 'text' ? undefined : inputMode}
        maxLength={maxLength}
        onChange={(e) => onChange?.(e.target.value)}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
      />

      <div className={styles.suffix}>
        {clearable && hasValue && !disabled && (
          <button
            type="button"
            className={styles.clearBtn}
            aria-label="Clear"
            onClick={() => {
              onChange?.('');
              inputRef.current?.focus();
            }}
          >
            <ClearIcon />
          </button>
        )}
        <InfoIcon text={info} />
        <span className={styles.divider} />
        <StatusIcon status={fieldStatus} />
      </div>
    </div>
  );
}
