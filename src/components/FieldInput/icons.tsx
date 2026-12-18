import styles from './icons.module.css';

export type FieldStatus =
  | 'empty'
  | 'verified'
  | 'success'
  | 'userFilled'
  | 'fuzzy'
  | 'error'
  | 'loading';

export function StatusIcon({ status }: { status: FieldStatus }) {
  switch (status) {
    case 'fuzzy':
      return <AlertIcon />;
    case 'error':
      return <ErrorMark />;
    case 'loading':
      return <Spinner />;
    case 'empty':
      return <FilledCheck color="var(--check-ink, var(--color-input-stroke))" />;
    case 'success':
      return <FilledCheck color="var(--color-success)" />;
    default:
      return <FilledCheck color="var(--color-brand-primary)" />;
  }
}

export function Spinner() {
  return (
    <span className={styles.spinner} role="status" aria-label="Loading">
      <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
        <circle cx="8" cy="8" r="6.5" stroke="var(--color-input-stroke)" strokeWidth="2" />
        <path
          d="M8 1.5a6.5 6.5 0 0 1 6.5 6.5"
          stroke="var(--color-brand-primary)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export function FilledCheck({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="8" fill={color} />
      <path
        d="m4.8 8.2 2 2 4-4.4"
        stroke="var(--color-label-inverse)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AlertIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="8" fill="var(--color-caution)" />
      <path d="M8 4.2v4.4" stroke="var(--color-label-inverse)" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="8" cy="11.2" r="0.95" fill="var(--color-label-inverse)" />
    </svg>
  );
}

export function ErrorMark({ color = 'var(--color-error)' }: { color?: string }) {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="8" fill={color} />
      <path
        d="m5.5 5.5 5 5m0-5-5 5"
        stroke="var(--color-label-inverse)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function InfoIcon({ text }: { text?: string }) {
  const svg = (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="7" stroke="var(--color-info)" strokeWidth="1.3" />
      <circle cx="8" cy="5" r="0.9" fill="var(--color-info)" />
      <path d="M8 7.5v4" stroke="var(--color-info)" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
  if (!text) return svg;
  return (
    <span className={styles.infoWrap}>
      {svg}
      <span className={styles.tooltip} role="tooltip">{text}</span>
    </span>
  );
}

export function ClearIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden>
      <path
        d="m4.5 4.5 7 7m0-7-7 7"
        stroke="var(--color-label-basic)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CalendarIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden>
      <rect x="1.5" y="2.5" width="13" height="12" rx="2" stroke="var(--color-label-tertiary)" strokeWidth="1.3" />
      <path d="M5 1v3M11 1v3" stroke="var(--color-label-tertiary)" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M1.5 6.5h13" stroke="var(--color-label-tertiary)" strokeWidth="1.3" />
    </svg>
  );
}

export function ChevronDown() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden>
      <path
        d="m4 6 4 4 4-4"
        stroke="var(--color-label-tertiary)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SearchIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden>
      <circle cx="7" cy="7" r="5" stroke="var(--color-label-tertiary)" strokeWidth="1.5" />
      <path d="m11 11 3 3" stroke="var(--color-label-tertiary)" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
