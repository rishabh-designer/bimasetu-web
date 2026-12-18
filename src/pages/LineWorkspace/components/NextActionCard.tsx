import { Tooltip } from 'antd';
import clsx from 'clsx';
import Button from '../../../components/Button';
import { NextAction } from '../../../services/types';

const TONE: Record<string, { border: string; tint: string }> = {
  amber:   { border: 'border-warning-300', tint: '#fff7e8' },
  blue:    { border: 'border-primary-100', tint: '#f6f3fe' },
  red:     { border: 'border-error-300',   tint: '#ffeded' },
  neutral: { border: 'border-neutral-200', tint: '#f6f7f9' },
  violet:  { border: 'border-primary-100', tint: '#f4f1ff' },
  green:   { border: 'border-success-200', tint: '#eef9e8' },
};

/** One primary action, at most two secondaries; no buttons when the viewer cannot act. */
export default function NextActionCard({
  action,
  canAct,
  busy,
  onAction,
}: {
  action: NextAction;
  canAct: boolean;
  busy: boolean;
  onAction: (code: string) => void;
}) {
  return (
    <div
      className={clsx(
        'flex items-start gap-4 rounded-3xl border px-4 py-3',
        (TONE[action.tone] || TONE.neutral).border,
      )}
      style={{
        backgroundImage: `linear-gradient(163deg, #FFFFFF 50%, ${(TONE[action.tone] || TONE.neutral).tint} 100%)`,
      }}
    >
      <div className="min-w-0 flex-1">
        <div className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
          {action.label}
        </div>
        <div className="mt-3 text-lg-sb leading-none text-neutral-900">{action.text}</div>
        {action.why && (
          <div className="mt-3 text-sm leading-none text-neutral-600">{action.why}</div>
        )}
      </div>
      {canAct && action.actions.length > 0 && (
        <div className="flex shrink-0 flex-wrap gap-2 self-end">
          {action.actions.map((a, i) => {
            const btn = (
              <Button
                key={a.code}
                size="sm"
                variant={i === 0 ? 'primary' : 'secondary'}
                disabled={!!a.disabledReason || busy}
                onClick={() => onAction(a.code)}
              >
                {a.label}
              </Button>
            );
            return a.disabledReason ? (
              <Tooltip key={a.code} title={a.disabledReason}>
                <span>{btn}</span>
              </Tooltip>
            ) : (
              btn
            );
          })}
        </div>
      )}
    </div>
  );
}
