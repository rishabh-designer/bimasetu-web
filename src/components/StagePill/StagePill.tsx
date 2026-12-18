import Indicator from '../Indicator';
import { pickStageTone } from './stageTone';
import type { StagePillProps } from './types';

/** A Stage, as Endorse's status pill: the tint, line and dot carry the phase, the label stays ink.

    <StagePill stage={line.stage}>{line.stageName}</StagePill>
    <StagePill stage={r.stage} outcome="lost">Lost - Quote Sent</StagePill> */
export default function StagePill({
  stage,
  outcome,
  className,
  children,
}: StagePillProps) {
  const tone =
    outcome === 'lost'
      ? 'error'
      : outcome === 'won'
        ? 'success'
        : pickStageTone(stage);
  return (
    <Indicator tone={tone} dot inkLabel className={className}>
      {children}
    </Indicator>
  );
}
