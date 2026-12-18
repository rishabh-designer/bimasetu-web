import { useNavigate } from 'react-router-dom';
import { WaitingChip } from '../../components/Chips';
import EmptyState from '../../components/EmptyState';

const TINT: Record<string, string> = {
  US: '#F4F1FF',
  CLIENT: '#FFF9E6',
  INSURER: '#FFF4EE',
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
              <button
                key={g.key}
                type="button"
                onClick={() => navigate(`/opportunities?waitingOn=${g.key}`)}
                className="focus-ring flex min-w-0 cursor-pointer flex-col items-start gap-2 overflow-hidden rounded-2xl border-[0.5px] border-solid border-side-focus bg-neutral-0 p-4 text-left transition-[border-color,box-shadow] duration-150 hover:border-neutral-0 hover:shadow-glow-lg focus-visible:outline-none"
                style={{ backgroundImage: `linear-gradient(163deg, #FFFFFF 0%, ${TINT[g.key] ?? '#F4F1FF'} 100%)` }}
              >
                <WaitingChip waitingOn={g.key as any} />
                <span className="text-[28px] font-medium leading-none text-side-ink">
                  {g.total}
                </span>
                <div className="flex flex-col gap-0.5">
                  {g.rows.map((r) => (
                    <span key={r.stage} className="text-[10px] font-medium leading-none text-side-faint">
                      {r.stageName}: {r.count}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
      <div role="separator" aria-hidden className="ikkat-line" />
    </>
  );
}
