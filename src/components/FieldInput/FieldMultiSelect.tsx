import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { ChevronDown, FilledCheck, InfoIcon, StatusIcon, type FieldStatus } from './icons';
import fieldStyles from './FieldInput.module.css';
import styles from './FieldSelect.module.css';
import multiStyles from './FieldMultiSelect.module.css';

export interface FieldMultiSelectProps {
  value?: string[];
  onChange?: (value: string[]) => void;
  status?: string;
  options: { value: string; label: string }[];
  placeholder?: string;
  info?: string;
  id?: string;
  'aria-label'?: string;
}

function antStatusToField(antStatus: string | undefined, hasValue: boolean): FieldStatus {
  if (antStatus === 'error') return 'error';
  if (antStatus === 'warning') return 'fuzzy';
  return hasValue ? 'userFilled' : 'empty';
}

export function FieldMultiSelect({
  value = [],
  onChange,
  status: antStatus,
  options,
  placeholder = 'Select…',
  info,
  id,
  'aria-label': ariaLabel,
}: FieldMultiSelectProps) {
  const listId = useId();
  const triggerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpenState] = useState(false);
  const [active, setActive] = useState(0);

  const hasValue = value.length > 0;
  const fieldStatus = antStatusToField(antStatus, hasValue);

  const setOpen = (next: boolean) => {
    setOpenState(next);
    if (!next) requestAnimationFrame(() => triggerRef.current?.focus());
  };

  useEffect(() => {
    if (!open) return;
    listRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const onDown = (e: PointerEvent) => {
      const wrapper = triggerRef.current?.closest('[data-field-select]');
      if (wrapper && !wrapper.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const toggle = (optValue: string) => {
    const next = value.includes(optValue)
      ? value.filter((v) => v !== optValue)
      : [...value, optValue];
    onChange?.(next);
  };

  const remove = (optValue: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onChange?.(value.filter((v) => v !== optValue));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); return; }
    if (e.key === 'Tab' && open) { setOpen(false); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) { setOpen(true); return; }
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i + step + options.length) % options.length);
    }
    if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault();
      if (options[active]) toggle(options[active].value);
    }
    if ((e.key === 'Enter' || e.key === ' ') && !open) {
      e.preventDefault();
      setOpen(true);
    }
  };

  return (
    <div
      className={fieldStyles.wrapper}
      data-status={fieldStatus}
      data-open={open || undefined}
      data-field-select
    >
      <div className={styles.root} style={{ position: 'relative' }}>
        <div
          ref={triggerRef}
          id={id}
          role="combobox"
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          tabIndex={0}
          className={multiStyles.trigger}
          onClick={() => setOpen(!open)}
          onKeyDown={onKeyDown}
        >
          {hasValue ? (
            <div className={multiStyles.chips}>
              {value.map((v) => {
                const label = options.find((o) => o.value === v)?.label ?? v;
                return (
                  <span key={v} className={multiStyles.chip}>
                    <span className={multiStyles.chipLabel}>{label}</span>
                    <button
                      type="button"
                      className={multiStyles.chipRemove}
                      aria-label={`Remove ${label}`}
                      onClick={(e) => remove(v, e)}
                    >
                      ×
                    </button>
                  </span>
                );
              })}
            </div>
          ) : (
            <span className={multiStyles.placeholder}>{placeholder}</span>
          )}
        </div>

        {open && (
          <ul ref={listRef} id={listId} role="listbox" className={styles.list} aria-multiselectable>
            {options.map((opt, i) => {
              const selected = value.includes(opt.value);
              return (
                <li
                  key={opt.value}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={selected}
                  className={styles.option}
                  data-active={i === active || undefined}
                  onPointerEnter={() => setActive(i)}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => toggle(opt.value)}
                >
                  <span className={styles.optionLabel}>{opt.label}</span>
                  <FilledCheck
                    color={selected ? 'var(--color-success)' : 'var(--color-input-stroke)'}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className={fieldStyles.suffix}>
        <span className={fieldStyles.chevron}><ChevronDown /></span>
        <InfoIcon text={info} />
        <span className={fieldStyles.divider} />
        <StatusIcon status={fieldStatus} />
      </div>
    </div>
  );
}
