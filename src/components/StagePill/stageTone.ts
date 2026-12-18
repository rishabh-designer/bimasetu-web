import type { IndicatorTone } from '../Indicator';

/** Setu's 15 stages coloured by phase, using BimaEndorse's indicator tones.
    1-3 early (grey) · 4-5 RFQ with the client (yellow) · 6-7 quotes with insurers (orange)
    8-11 closing the sale (blue) · 12-14 paperwork (violet) · 15 policy copy sent (green) */
const PHASES: { upTo: number; tone: IndicatorTone }[] = [
  { upTo: 3, tone: 'muted' },
  { upTo: 5, tone: 'caution' },
  { upTo: 7, tone: 'orange' },
  { upTo: 11, tone: 'info' },
  { upTo: 14, tone: 'brand' },
  { upTo: 15, tone: 'success' },
];

export function pickStageTone(stage?: number | null): IndicatorTone {
  if (!stage) return 'muted';
  return PHASES.find((p) => stage <= p.upTo)?.tone ?? 'muted';
}
