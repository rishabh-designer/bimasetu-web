import { useRef, useState, type DragEvent } from 'react';
import styles from './UploadField.module.css';

export interface UploadFieldProps {
  title?: string;
  hint?: string;
  accept?: string;
  maxBytes?: number;
  validate?: (file: File) => string | null;
  onFile: (file: File) => void;
}

type State = 'default' | 'failure';

/**
 * UploadField — BimaNetra Interactive Input (Upload) ported for Setu.
 * 200 px drop zone with 3-D illustration. Default: dashed-blue. Failure: solid-red.
 * Calls onFile with the File object on a valid pick or drop.
 */
export function UploadField({
  title = 'Choose a CSV file',
  hint = 'Valid rows are added; rows that fail come back in an error file.',
  accept = '.csv,text/csv',
  maxBytes = 10 * 1024 * 1024,
  validate,
  onFile,
}: UploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>('default');
  const [failReason, setFailReason] = useState('');
  const [dragging, setDragging] = useState(false);

  const take = (file: File) => {
    if (validate) {
      const err = validate(file);
      if (err) { setFailReason(err); setState('failure'); return; }
    } else if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setFailReason(`${file.name} is not a CSV file`);
      setState('failure');
      return;
    }
    if (file.size > maxBytes) {
      setFailReason(`${file.name} exceeds the size limit`);
      setState('failure');
      return;
    }
    setState('default');
    onFile(file);
  };

  const browse = () => {
    if (inputRef.current) inputRef.current.value = '';
    inputRef.current?.click();
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) take(f);
  };

  return (
    <div
      className={styles.zone}
      data-state={state}
      data-dragging={dragging || undefined}
      role="button"
      tabIndex={0}
      onClick={browse}
      onKeyDown={(e) =>
        (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), browse())
      }
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <img
        src={
          state === 'failure'
            ? '/media/upload/failure.webp'
            : '/media/upload/default.webp'
        }
        alt=""
        aria-hidden
        className={styles.art}
      />
      <div className={styles.text}>
        <p className={styles.title}>
          {state === 'default' && (
            <img
              src="/media/upload/glyph.svg"
              alt=""
              aria-hidden
              className={styles.glyph}
            />
          )}
          {state === 'default' ? title : 'Could not read file'}
        </p>
        <p className={styles.sub}>
          {state === 'default' ? hint : failReason}
        </p>
      </div>
      {state === 'failure' && (
        <button
          type="button"
          className={styles.again}
          onClick={(e) => {
            e.stopPropagation();
            setState('default');
            browse();
          }}
        >
          Try again
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className={styles.input}
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) take(f);
        }}
      />
    </div>
  );
}
