import clsx from 'clsx';
import { Tooltip } from 'antd';
import { LineStatus, TaskState, WaitingOn } from '../services/types';
import Indicator, { type IndicatorTone } from './Indicator';

type Tone =
  'neutral' | 'green' | 'amber' | 'red' | 'blue' | 'violet' | 'primary';

/** The prototype's .chip tones: soft fill, a line of the same hue, the strong colour for text. */
const TONES: Record<Tone, string> = {
  neutral: 'bg-neutral-100 text-neutral-600 border-neutral-200',
  green: 'bg-success-50 text-success-700 border-success-200',
  amber: 'bg-warning-50 text-warning-700 border-warning-200',
  red: 'bg-error-50 text-error-600 border-error-200',
  blue: 'bg-blue-50 text-blue-600 border-blue-200',
  violet: 'bg-primary-25 text-primary-600 border-primary-100',
  primary: 'bg-primary-400 text-neutral-0 border-primary-400',
};

export function Chip({
  tone = 'neutral',
  children,
  dot,
  title,
  className,
}: {
  tone?: Tone;
  children: React.ReactNode;
  dot?: boolean;
  title?: string;
  className?: string;
}) {
  const el = (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-solid px-2.5 py-0.5 text-[12px] font-medium leading-5',
        TONES[tone],
        className,
      )}
    >
      {dot && (
        <i className="inline-block h-1.5 w-1.5 rounded-full bg-current" />
      )}
      {children}
    </span>
  );
  return title ? <Tooltip title={title}>{el}</Tooltip> : el;
}

const STATUS_TONE: Record<LineStatus, Tone> = {
  OPEN: 'green',
  TIME_PENDING: 'amber',
  WON: 'green',
  LOST: 'red',
  NO_APPETITE: 'red',
  DISQUALIFIED: 'red',
  WITHDRAWN: 'red',
  UNREACHABLE: 'red',
  REVISIT: 'neutral',
};

export const StatusChip = ({
  status,
  name,
  className,
}: {
  status: LineStatus;
  name: string;
  className?: string;
}) => (
  <Chip tone={STATUS_TONE[status]} dot className={className}>
    {name}
  </Chip>
);

/** Figma 1770:70531, Waiting On (global): BK (us) in brand violet, Client in caution yellow, Insurer in
    brand orange, each a white pill with a coloured line. */
const WAIT: Record<WaitingOn, { tone: IndicatorTone; label: string }> = {
  US: { tone: 'brand-outline', label: 'BK' },
  CLIENT: { tone: 'caution-outline', label: 'Client' },
  INSURER: { tone: 'orange-outline', label: 'Insurer' },
  NONE: { tone: 'neutral', label: '-' },
};

/** "Waiting on" has exactly three values (PRD §4.1); the hover says how it was derived. */
export const WaitingChip = ({
  waitingOn,
  why,
}: {
  waitingOn: WaitingOn;
  why?: string;
}) =>
  waitingOn === 'NONE' ? (
    <span className="text-side-muted">-</span>
  ) : (
    <Indicator tone={WAIT[waitingOn].tone} title={why} dot>
      {WAIT[waitingOn].label}
    </Indicator>
  );

const PRIORITY_TONE: Record<string, Tone> = {
  P0: 'red',
  P1: 'amber',
  P2: 'violet',
  P3: 'neutral',
};

/** Website-lead priority (PRD §12): P0 red, P1 amber, P2 violet, P3 grey. */
export const PriorityBadge = ({ priority }: { priority?: string | null }) =>
  priority ? <Chip tone={PRIORITY_TONE[priority]}>{priority}</Chip> : null;

const TASK_TONE: Record<TaskState, { tone: Tone; label: string }> = {
  ESCALATED: { tone: 'red', label: 'Escalated' },
  OVERDUE: { tone: 'red', label: 'Overdue' },
  DUE_TODAY: { tone: 'amber', label: 'Due today' },
  UPCOMING: { tone: 'neutral', label: 'Upcoming' },
  DONE: { tone: 'green', label: 'Done' },
};

export const TaskStateChip = ({ state }: { state: TaskState }) => (
  <Chip tone={TASK_TONE[state].tone}>{TASK_TONE[state].label}</Chip>
);

export const RouteChip = ({
  route,
  switched,
  className,
}: {
  route: string | null;
  switched?: boolean;
  className?: string;
}) =>
  route ? (
    <Chip
      tone="violet"
      title={switched ? 'Switched from DUA (one-way)' : undefined}
      className={className}
    >
      {route === 'DUA' ? 'DUA' : switched ? 'Non-DUA · switched' : 'Non-DUA'}
    </Chip>
  ) : (
    <Chip className={className}>Route unknown</Chip>
  );

export const ProvisionalChip = ({ className }: { className?: string }) => (
  <Chip tone="amber" title="Identified but not yet KYC verified" className={className}>
    Provisional
  </Chip>
);
