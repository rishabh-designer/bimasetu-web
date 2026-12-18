import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ClearIcon, FilledCheck, InfoIcon, SearchIcon, StatusIcon, type FieldStatus } from './icons';
import fieldStyles from './FieldInput.module.css';
import styles from './FieldSelect.module.css';

export interface SelectOption {
  value: string;
  label: string;
}

export interface FieldSelectProps {
  /** Injected by antd Form.Item */
  value?: string;
  /** Injected by antd Form.Item */
  onChange?: (value: string | undefined) => void;
  /** Injected by antd Form.Item: '' | 'error' | 'warning' */
  status?: string;
  options: SelectOption[];
  placeholder?: string;
  allowClear?: boolean;
  showSearch?: boolean;
  searchPlaceholder?: string;
  disabled?: boolean;
  /** Tooltip shown on hover of the ⓘ icon */
  info?: string;
  id?: string;
  'aria-label'?: string;
}

function antStatusToField(antStatus: string | undefined, hasValue: boolean): FieldStatus {
  if (antStatus === 'error') return 'error';
  if (antStatus === 'warning') return 'fuzzy';
  return hasValue ? 'userFilled' : 'empty';
}

/**
 * FieldSelect — BimaNetra/BimaEndorse select field.
 * Drop-in replacement for antd Select inside Form.Item.
 * Keyboard: ↑/↓ move, Enter/Space pick, Esc close, Tab close.
 */
export function FieldSelect({
  value,
  onChange,
  status: antStatus,
  options,
  placeholder = 'Select…',
  allowClear = false,
  showSearch = false,
  searchPlaceholder = 'Search…',
  disabled = false,
  info,
  id,
  'aria-label': ariaLabel,
}: FieldSelectProps) {
  const listId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpenState] = useState(false);
  const [active, setActive] = useState(-1);
  const [query, setQuery] = useState('');
  const [listPos, setListPos] = useState<{ top: number; left: number; width: number } | null>(null);

  const hasValue = !!value;
  const fieldStatus = antStatusToField(antStatus, hasValue);

  const selectedLabel = options.find((o) => o.value === value)?.label;

  const needle = query.trim().toLowerCase();
  const filtered = needle
    ? options.filter((o) => o.label.toLowerCase().includes(needle))
    : options;

  const setOpen = (next: boolean) => {
    setOpenState(next);
    setQuery('');
    if (next) {
      const idx = options.findIndex((o) => o.value === value);
      setActive(Math.max(0, idx));
      const rect = wrapperRef.current?.getBoundingClientRect();
      if (rect) setListPos({ top: rect.bottom + 4, left: rect.left, width: rect.width });
    } else {
      setListPos(null);
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  };

  useEffect(() => {
    if (!open) return;
    if (showSearch) searchRef.current?.focus({ preventScroll: true });
    const onDown = (e: PointerEvent) => {
      const inList = listRef.current?.contains(e.target as Node);
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node) && !inList) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const pick = (opt: SelectOption) => {
    onChange?.(opt.value);
    setOpen(false);
  };

  const clear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange?.(undefined);
    triggerRef.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (disabled) return;
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === 'Tab' && open) {
      setOpen(false);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) return setOpen(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      if (filtered.length) setActive((i) => (i + step + filtered.length) % filtered.length);
    } else if (
      (e.key === 'Enter' || e.key === ' ') &&
      e.currentTarget.tagName === 'BUTTON'
    ) {
      e.preventDefault();
      if (open && active >= 0 && filtered[active]) pick(filtered[active]);
      else setOpen(true);
    }
  };

  return (
    <div
      ref={wrapperRef}
      className={fieldStyles.wrapper}
      data-status={fieldStatus}
      data-locked={disabled || undefined}
      data-open={open || undefined}
      data-field-select
    >
      <div className={styles.root}>
        {showSearch && open ? (
          <div className={styles.searchTrigger}>
            <SearchIcon />
            <input
              ref={searchRef}
              id={id}
              type="text"
              className={styles.searchTriggerInput}
              aria-label={ariaLabel ?? placeholder}
              placeholder={selectedLabel ?? placeholder}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (active >= 0 && filtered[active]) pick(filtered[active]);
                  return;
                }
                if (e.key === 'Tab') e.preventDefault();
                onKeyDown(e as KeyboardEvent<HTMLElement>);
              }}
            />
          </div>
        ) : (
          <button
            ref={triggerRef}
            id={id}
            type="button"
            role="combobox"
            className={`${styles.trigger} selectTrigger`}
            aria-label={ariaLabel}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={listId}
            aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
            data-empty={!hasValue || undefined}
            disabled={disabled}
            onClick={() => setOpen(!open)}
            onKeyDown={onKeyDown}
          >
            {selectedLabel ?? placeholder}
          </button>
        )}

        {open && createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            className={styles.list}
            style={listPos ? { position: 'fixed', top: listPos.top, left: listPos.left, width: listPos.width, right: 'auto', zIndex: 1100 } : undefined}
          >
            {!filtered.length && (
              <li key="__empty" role="presentation" className={styles.searchEmpty}>
                No options match
              </li>
            )}
            {filtered.map((opt, i) => {
              const selected = opt.value === value;
              return (
                <li
                  key={opt.value ?? i}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={selected}
                  className={styles.option}
                  data-active={i === active || undefined}
                  onPointerEnter={() => setActive(i)}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => pick(opt)}
                >
                  <span className={styles.optionLabel}>{opt.label}</span>
                  <FilledCheck
                    color={selected ? 'var(--color-success)' : 'var(--color-input-stroke)'}
                  />
                </li>
              );
            })}
          </ul>,
          document.body
        )}
      </div>

      <div className={fieldStyles.suffix}>
        {allowClear && hasValue && !disabled && (
          <button
            type="button"
            className={fieldStyles.clearBtn}
            aria-label="Clear"
            onClick={clear}
          >
            <ClearIcon />
          </button>
        )}
        <span className={fieldStyles.chevron}>
          <ChevronDown />
        </span>
        <InfoIcon text={info} />
        <span className={fieldStyles.divider} />
        <StatusIcon status={fieldStatus} />
      </div>
    </div>
  );
}
