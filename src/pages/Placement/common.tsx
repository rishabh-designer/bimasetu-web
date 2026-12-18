import { Chip } from '../../components/Chips';
import Indicator from '../../components/Indicator';
import { PlacementCase, PlacementClock } from '../../services/placement';
import { workingDuration } from '../../utils/format';

/** Who the case waits on, as the global Waiting On pill (Figma 1770:70531): BK's own desks in violet,
    insurers in orange. */
export function WaitingChip({ waitingOn }: { waitingOn: PlacementCase['waitingOn'] }) {
  switch (waitingOn) {
    case 'PLACEMENT':
      return <Indicator tone="brand-outline">On placement</Indicator>;
    case 'RM':
      return <Indicator tone="brand-outline">On the RM</Indicator>;
    case 'INSURER':
      return <Indicator tone="orange-outline">On insurers</Indicator>;
    default:
      return <Indicator>Done</Indicator>;
  }
}

/** The running clock: time left (or over) in working time. External clocks only show; they never breach. */
export function ClockChip({ clock }: { clock: PlacementClock | null }) {
  if (!clock) return <span className="text-neutral-400">—</span>;
  if (clock.remainingMins === null) return <Chip>{clock.slaId}</Chip>;
  const left = clock.remainingMins;
  if (clock.breached)
    return (
      <Chip tone="red" dot>
        {clock.slaId} · {workingDuration(-left) || 'just now'} over
      </Chip>
    );
  if (left < 0)
    return (
      <Chip tone="neutral">
        {clock.slaId} · past target ({clock.ownerType === 'EXTERNAL' ? 'external' : ''})
      </Chip>
    );
  return (
    <Chip tone={left <= 60 && clock.ownerType === 'INTERNAL' ? 'amber' : 'green'}>
      {clock.slaId} · {workingDuration(left) || `${left} working min`} left
    </Chip>
  );
}

export const STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  DO_NOT_FLOAT: 'Do not float',
};

export const APPETITE_LABEL: Record<string, string> = { YES: 'Yes', NO: 'No', LIMITED: 'Limited' };

export const LOB_LABEL: Record<string, string> = {
  PROPERTY: 'Property',
  MARINE: 'Marine',
  CAR_EAR: 'CAR / EAR',
  EB: 'Employee benefits',
  LIABILITY: 'Liability',
  LIABILITY_CRIME: 'Liability (crime)',
};

export const SCENARIO_LABEL: Record<string, string> = {
  PREFERRED: 'Preferred',
  NON_PREFERRED: 'Non-preferred',
  RENEWAL: 'Renewal',
};

export const PLACEMENT_GROUPS = ['EB', 'Liability', 'P&C'];

/** A card with a heading (the shared Card has none). */
export function Panel({ title, extra, children }: { title: string; extra?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-solid border-neutral-200 bg-neutral-0 p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="m-0 text-base font-semibold">{title}</h3>
        {extra}
      </div>
      {children}
    </div>
  );
}
