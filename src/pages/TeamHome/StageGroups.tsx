import { useNavigate } from 'react-router-dom';
import { WaitingChip } from '../../components/Chips';
import EmptyState from '../../components/EmptyState';

const TINT: Record<string, string> = {
  US: '#F4F1FF',
  CLIENT: '#FFF9E6',
  INSURER: '#EDFAF5',
  NONE: '#F4F5F6',
};

/** The team home's numbers, in RenewalNumbers' place: open lines by stage, one tile per side the line waits on
    (us, the client, the insurer); a stage opens Opportunities on it. Then the Ikkat Line.

    <StageGroups groups={groups} empty={!data.pipeline.length} /> */
export interface StageGroup {
  key: string;
  total: number;
  rows: { stage: number; stageName: string; count: number }[];
}

export interface StageGroupsProps {
  groups: StageGroup[];
  /** no open line in the team at all */
  empty: boolean;
}

export default function StageGroups({ groups, empty }: StageGroupsProps) {
  const navigate = useNavigate();
  return (
    <>
      <section className="flex flex-col gap-3 pb-6">
        <h2 className="m-0 text-lg font-semibold leading-[24.8px] text-[#171630]">
          Opportunities by Stage
        </h2>
        {empty ? (
          <EmptyState title="No open lines in the team" />
        ) : (
          // tiles, as Home's numbers are: an overview that leads to the lists, not a list
          <div className="grid gap-3 md:grid-cols-3">
            {groups.map((g) => (
              <div
                key={g.key}
                className="rounded-lg border-[0.5px] border-solid border-side-focus p-4"
                style={{ backgroundImage: `linear-gradient(163deg, #FFFFFF 0%, ${TINT[g.key] ?? '#F4F1FF'} 100%)` }}
              >
                <div className="mb-2 flex flex-col gap-1">
                  <WaitingChip waitingOn={g.key as any} />
                  <span className="text-sm font-semibold text-side-ink">
                    {g.total}
                  </span>
                </div>
                {g.rows.map((r) => (
                  <button
                    key={r.stage}
                    type="button"
                    onClick={() => navigate(`/opportunities?stage=${r.stage}`)}
                    className="focus-ring flex w-full cursor-pointer justify-between border-none bg-transparent py-1 text-left text-sm font-medium text-side-muted hover:text-side-cta"
                  >
                    <span>{r.stageName}</span>
                    <span className="text-side-ink">{r.count}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </section>
      <div role="separator" aria-hidden className="ikkat-line" />
    </>
  );
}
