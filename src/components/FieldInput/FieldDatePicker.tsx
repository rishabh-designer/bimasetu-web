import { useState } from 'react';
import { DatePicker } from 'antd';
import type { Dayjs } from 'dayjs';
import { CalendarIcon, ClearIcon, InfoIcon, StatusIcon, type FieldStatus } from './icons';
import styles from './FieldInput.module.css';

export interface FieldDatePickerProps {
  /** Injected by antd Form.Item */
  value?: Dayjs;
  /** Injected by antd Form.Item */
  onChange?: (value: Dayjs | null) => void;
  /** Injected by antd Form.Item: '' | 'error' | 'warning' */
  status?: string;
  format?: string;
  placeholder?: string;
  /** Tooltip shown on hover of the ⓘ icon */
  info?: string;
  disabled?: boolean;
  disabledDate?: (date: Dayjs) => boolean;
  showTime?: boolean | { format?: string; minuteStep?: number };
  disabledTime?: (date: Dayjs) => object;
}

function antStatusToField(antStatus: string | undefined, hasValue: boolean): FieldStatus {
  if (antStatus === 'error') return 'error';
  if (antStatus === 'warning') return 'fuzzy';
  return hasValue ? 'userFilled' : 'empty';
}

/**
 * FieldDatePicker — DatePicker styled as a FieldInput.
 * Suffix stack: [✕ clear?] [📅 calendar] [(i) info] [| divider] [✓ status]
 * No prefix — calendar lives in the suffix, like FieldSelect's chevron.
 */
export function FieldDatePicker({
  value,
  onChange,
  status: antStatus,
  format,
  placeholder,
  info,
  disabled = false,
  disabledDate,
  showTime,
  disabledTime,
}: FieldDatePickerProps) {
  const hasTime = !!showTime;
  if (!format) format = hasTime ? 'D MMM YYYY, HH:mm' : 'D MMM YYYY';
  if (!placeholder) placeholder = hasTime ? 'Select date and time' : 'Select date';
  const [open, setOpen] = useState(false);
  const hasValue = !!value;
  const fieldStatus = antStatusToField(antStatus, hasValue);

  return (
    <div
      className={styles.wrapper}
      data-status={fieldStatus}
      data-open={open || undefined}
      data-locked={disabled || undefined}
    >
      <DatePicker
        className={styles.pickerInput}
        value={value}
        onChange={onChange}
        format={format}
        placeholder={placeholder}
        disabled={disabled}
        disabledDate={disabledDate}
        showTime={showTime as any}
        disabledTime={disabledTime as any}
        showNow={false}
        variant="borderless"
        allowClear={false}
        suffixIcon={null}
        onOpenChange={setOpen}
        style={{ flex: 1, minWidth: 0, padding: 0 }}
        popupStyle={{ zIndex: 1100 }}
      />

      <div className={styles.suffix}>
        {hasValue && !disabled && (
          <button
            type="button"
            className={styles.clearBtn}
            aria-label="Clear date"
            onClick={() => onChange?.(null)}
          >
            <ClearIcon />
          </button>
        )}
        <CalendarIcon />
        <InfoIcon text={info} />
        <span className={styles.divider} />
        <StatusIcon status={fieldStatus} />
      </div>
    </div>
  );
}
