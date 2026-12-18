import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import {
  XIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  AlertTriangleIcon,
  InfoIcon,
  BellIcon,
} from 'lucide-react';

export type ToastVariant =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'error'
  | 'caution'
  | 'info'
  | 'secondary';

interface ToastConfig {
  from: string;
  to: string;
  border: string;
  line: string;
  iconColor: string;
  Icon: React.ElementType;
}

const VARIANTS: Record<ToastVariant, ToastConfig> = {
  neutral: {
    from: '#ffffff',
    to: '#f2f3f7',
    border: '#e8eaf0',
    line: '#45455e',
    iconColor: '#5a5a72',
    Icon: InfoIcon,
  },
  primary: {
    from: '#f4f1ff',
    to: '#e8e2ff',
    border: '#d9cefa',
    line: '#4318d4',
    iconColor: '#4318d4',
    Icon: CheckCircleIcon,
  },
  success: {
    from: '#eef9e8',
    to: '#d3f0df',
    border: '#bde6ce',
    line: '#12b76a',
    iconColor: '#12b76a',
    Icon: CheckCircleIcon,
  },
  error: {
    from: '#ffeded',
    to: '#fee4e2',
    border: '#fbd9d5',
    line: '#d92d20',
    iconColor: '#d92d20',
    Icon: AlertCircleIcon,
  },
  caution: {
    from: '#fff7e8',
    to: '#fdefd2',
    border: '#f7e3be',
    line: '#f79009',
    iconColor: '#dc6803',
    Icon: AlertTriangleIcon,
  },
  info: {
    from: '#f0f9ff',
    to: '#e0f2fe',
    border: '#bae6fd',
    line: '#0284c7',
    iconColor: '#0284c7',
    Icon: InfoIcon,
  },
  secondary: {
    from: '#f6f7f9',
    to: '#e8eaf0',
    border: '#d6dae4',
    line: '#7a7a92',
    iconColor: '#7a7a92',
    Icon: BellIcon,
  },
};

export interface ToastProps {
  message: string;
  variant?: ToastVariant;
  /** Auto-dismiss duration in ms. Default 4000. */
  duration?: number;
  onClose: () => void;
}

// ── Imperative API ────────────────────────────────────────────────────────────

interface ToastItem extends ToastProps {
  id: number;
}

type Subscriber = (items: ToastItem[]) => void;

let _items: ToastItem[] = [];
let _id = 0;
const _subs = new Set<Subscriber>();

function _notify() {
  _subs.forEach((s) => s([..._items]));
}

function _add(variant: ToastVariant, message: string, duration?: number) {
  const id = ++_id;
  _items = [..._items, { id, message, variant, duration, onClose: () => _remove(id) }];
  _notify();
}

function _remove(id: number) {
  _items = _items.filter((t) => t.id !== id);
  _notify();
}

export const toast = {
  success: (msg: string, duration?: number) => _add('success', msg, duration),
  error: (msg: string, duration?: number) => _add('error', msg, duration),
  info: (msg: string, duration?: number) => _add('info', msg, duration),
  warning: (msg: string, duration?: number) => _add('caution', msg, duration),
  neutral: (msg: string, duration?: number) => _add('neutral', msg, duration),
};

export function ToastContainer() {
  const [items, setItems] = useState<ToastItem[]>([]);
  const setRef = useRef(setItems);
  setRef.current = setItems;

  useEffect(() => {
    const sub: Subscriber = (next) => setRef.current(next);
    _subs.add(sub);
    return () => { _subs.delete(sub); };
  }, []);

  return (
    <>
      {items.map((item) => (
        <Toast key={item.id} {...item} />
      ))}
    </>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export function Toast({
  message,
  variant = 'neutral',
  duration = 4000,
  onClose,
}: ToastProps) {
  const v = VARIANTS[variant];
  const [visible, setVisible] = useState(false);

  // Trigger enter animation on mount
  useEffect(() => {
    const raf = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  // Auto-dismiss
  useEffect(() => {
    const t = setTimeout(() => {
      setVisible(false);
      setTimeout(onClose, 200);
    }, duration);
    return () => clearTimeout(t);
  }, [duration, onClose]);

  const dismiss = () => {
    setVisible(false);
    setTimeout(onClose, 200);
  };

  return createPortal(
    <>
      <style>{`
        @keyframes toast-line-rtl {
          from { transform: scaleX(1); }
          to   { transform: scaleX(0); }
        }
      `}</style>
      <div
        role="alert"
        aria-live="polite"
        className={clsx(
          'group fixed right-6 top-6 z-[9999] flex w-[320px] overflow-hidden rounded-2xl border border-solid transition-all duration-200',
          visible
            ? 'translate-y-0 opacity-100'
            : '-translate-y-2 opacity-0 pointer-events-none',
        )}
        style={{
          backgroundImage: `linear-gradient(135deg, ${v.from} 0%, ${v.to} 100%)`,
          borderColor: v.border,
        }}
      >
        {/* Content row */}
        <div className="flex flex-1 items-center gap-2 px-4 py-[14px] pr-10">
          <v.Icon size={16} color={v.iconColor} className="shrink-0" />
          <p className="m-0 flex-1 text-sm font-medium leading-snug text-neutral-900">
            {message}
          </p>
        </div>

        {/* Close button — only visible on group hover */}
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close"
          className="absolute right-0 top-0 flex cursor-pointer items-center justify-center border-none bg-transparent p-[18px] opacity-0 transition-opacity group-hover:opacity-100"
        >
          <XIcon size={14} color={v.iconColor} />
        </button>

        {/* Auto-dismiss progress line (right-to-left depletion) */}
        <div className="absolute bottom-0 left-0 right-0 px-4 pb-0">
          <div
            className="h-[3px] w-full origin-left rounded-full"
            style={{
              backgroundColor: v.line,
              animation: `toast-line-rtl ${duration}ms linear forwards`,
            }}
          />
        </div>
      </div>
    </>,
    document.body,
  );
}
