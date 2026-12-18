import { Stepper, StepItem, StepState } from '../../../components/Stepper';
import { LineWorkspace } from '../../../services/types';
import { fmtDateTime } from '../../../utils/format';

const STATE: Record<string, StepState> = {
  DONE: 'done',
  CURRENT: 'current',
  UPCOMING: 'upcoming',
};

/**
 * The stage spine, as BimaNetra's checkout stepper: one horizontal row of step pills, each over a bar.
 * Skipped stages are hidden, not greyed (PRD §4.2); hover shows entered / left.
 * QA 32: no stage numbers (they skip on shorter routes).
 */
export default function StageTrack({ line }: { line: LineWorkspace }) {
  const steps: StepItem[] = line.stageTrack.map((s) => {
    // a stage ahead of the line keeps its earlier visits as history (e.g. Quote Sent before a DUA → Non-DUA switch)
    const earlier =
      s.state === 'UPCOMING' && s.visits.length > 0
        ? 'Reached before the opportunity went back; not reached on this route yet.\n'
        : '';
    const hover =
      s.visits.length > 0
        ? earlier +
          s.visits
            .map(
              (v) =>
                `entered ${fmtDateTime(v.enteredAt)}${v.leftAt ? ` · left ${fmtDateTime(v.leftAt)}` : ' · here now'}`,
            )
            .join('\n')
        : s.state === 'DONE'
          ? 'passed'
          : 'not reached yet';
    return {
      key: s.n,
      state: STATE[s.state] || 'upcoming',
      label: s.short,
      tip: <div className="whitespace-pre-line">{`${s.name}\n${hover}`}</div>,
    };
  });
  if (line.status === 'WON')
    steps.push({
      key: 'won',
      state: 'done',
      label: 'Won',
      tip: 'Every step is done - the policy copy is with the client',
    });
  return <Stepper steps={steps} label="Opportunity stages" />;
}
