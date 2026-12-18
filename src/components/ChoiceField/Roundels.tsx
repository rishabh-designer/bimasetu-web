/** Lucide animated icons for choice field status */
import { CheckCircle2, Circle } from 'lucide-react';

export function CheckRoundel() {
  return (
    <CheckCircle2
      width="16"
      height="16"
      className="mt-px shrink-0 text-side-success animate-pulse"
      aria-hidden
    />
  );
}

export function EmptyRoundel() {
  return (
    <Circle
      width="16"
      height="16"
      className="mt-px shrink-0 text-side-faint/56 transition-colors group-hover:text-side-muted"
      aria-hidden
    />
  );
}
