import { RfqQuestion, RfqStatus, LastSaved } from '../../services/rfq';
import { fmtDateTime } from '../../utils/format';
import { Chip } from '../Chips';
import { SaveState } from './useRfqDraft';

/** Jump to a question and focus its first input. */
export function jumpTo(qid: string) {
  const n = document.getElementById(`fq-${qid}`);
  if (!n) return;
  n.scrollIntoView({ block: 'center', behavior: 'smooth' });
  const i = n.querySelector<HTMLElement>('input,select,textarea,button');
  if (i) setTimeout(() => i.focus({ preventScroll: true }), 300);
}

/** The approval summary: every failing question, each linking to its field (PRD "On approve"). */
export function RfqErrorSummary({
  errors,
  questions,
}: {
  errors: Record<string, string>;
  questions: RfqQuestion[];
}) {
  const ids = questions.map((q) => q.questionId).filter((id) => errors[id]);
  if (!ids.length) return null;
  const label = (id: string) =>
    questions.find((q) => q.questionId === id)?.label || id;
  return (
    <div role="alert" className="rounded-lg bg-error-50 px-4 py-3 text-sm">
      <strong>
        {ids.length} answer{ids.length > 1 ? 's need' : ' needs'} attention
        before the RFQ can be approved.
      </strong>
      <ul className="m-0 mt-1.5 pl-5">
        {ids.map((id) => (
          <li key={id}>
            <button
              type="button"
              className="cursor-pointer border-0 bg-transparent p-0 text-left text-blue-600 underline"
              onClick={() => jumpTo(id)}
            >
              {label(id)}
            </button>{' '}
            <span className="text-neutral-600">- {errors[id]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const STATUS_TONE: Record<RfqStatus, 'blue' | 'green' | 'amber' | 'violet'> = {
  DRAFT: 'blue',
  APPROVED: 'green',
  AWAITING_REAPPROVAL: 'amber',
  SENT: 'violet',
};

export const RfqStatusChip = ({
  status,
  label,
}: {
  status: RfqStatus;
  label: string;
}) => (
  <Chip tone={STATUS_TONE[status]} dot>
    {label}
  </Chip>
);

/** "Saved by the customer · 25 Nov, 3:04 pm" — shown to both sides (co-filling, last save wins). */
export function SaveLine({
  state,
  lastSaved,
  saveError,
  viewer,
}: {
  state: SaveState;
  lastSaved: LastSaved | null;
  saveError: string | null;
  viewer: 'CUSTOMER' | 'RM';
}) {
  if (state === 'saving')
    return <span className="text-sm text-neutral-500">Saving…</span>;
  if (state === 'error')
    return (
      <span className="text-sm text-error-600">
        Not saved - {saveError}. Your answers are kept here; try Save draft.
      </span>
    );
  if (state === 'dirty')
    return <span className="text-sm text-neutral-500">Unsaved changes…</span>;
  if (!lastSaved)
    return <span className="text-sm text-neutral-500">Not saved yet</span>;
  const who =
    lastSaved.by === 'CUSTOMER'
      ? viewer === 'CUSTOMER'
        ? 'you'
        : 'the customer'
      : viewer === 'RM'
        ? lastSaved.name
        : `your relationship manager (${lastSaved.name})`;
  return (
    <span className="text-sm text-neutral-500">
      Last saved by {who} · {fmtDateTime(lastSaved.at)}
    </span>
  );
}
