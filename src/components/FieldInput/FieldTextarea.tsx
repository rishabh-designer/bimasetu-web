import { useEffect, useRef } from 'react';
import { InfoIcon, StatusIcon, type FieldStatus } from './icons';
import styles from './FieldTextarea.module.css';

export interface FieldTextareaProps {
  /** Injected by antd Form.Item */
  value?: string | null;
  /** Injected by antd Form.Item */
  onChange?: (value: string) => void;
  /** Injected by antd Form.Item: '' | 'error' | 'warning' */
  status?: string;
  placeholder?: string;
  minRows?: number;
  maxRows?: number;
  maxLength?: number;
  disabled?: boolean;
  /** Tooltip shown on hover of the ⓘ icon */
  info?: string;
  name?: string;
  id?: string;
  'aria-label'?: string;
  onFocus?: () => void;
  onBlur?: () => void;
}

function antStatusToField(antStatus: string | undefined, hasValue: boolean): FieldStatus {
  if (antStatus === 'error') return 'error';
  if (antStatus === 'warning') return 'fuzzy';
  return hasValue ? 'userFilled' : 'empty';
}

const LINE_HEIGHT = 22; // px — matches font-size-200 at 1.375 line-height

export function FieldTextarea({
  value = '',
  onChange,
  status: antStatus,
  placeholder,
  minRows = 3,
  maxRows = 10,
  maxLength,
  disabled = false,
  info,
  name,
  id,
  'aria-label': ariaLabel,
  onFocus,
  onBlur,
}: FieldTextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const val = value ?? '';
  const hasValue = val.length > 0;
  const fieldStatus = antStatusToField(antStatus, hasValue);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    const minH = minRows * LINE_HEIGHT;
    const maxH = maxRows * LINE_HEIGHT;
    el.style.height = Math.max(minH, Math.min(el.scrollHeight, maxH)) + 'px';
    el.style.overflowY = el.scrollHeight > maxH ? 'auto' : 'hidden';
  }, [val, minRows, maxRows]);

  return (
    <div
      className={styles.wrapper}
      data-status={fieldStatus}
      data-locked={disabled || undefined}
    >
      <textarea
        ref={ref}
        id={id}
        name={name}
        className={styles.textarea}
        aria-label={ariaLabel}
        aria-invalid={fieldStatus === 'error' || undefined}
        data-empty={!hasValue || undefined}
        placeholder={placeholder}
        value={val}
        disabled={disabled}
        maxLength={maxLength}
        rows={minRows}
        onChange={(e) => onChange?.(e.target.value)}
        onFocus={onFocus}
        onBlur={onBlur}
      />

      <div className={styles.suffix}>
        <InfoIcon text={info} />
        <span className={styles.divider} />
        <StatusIcon status={fieldStatus} />
      </div>
    </div>
  );
}
