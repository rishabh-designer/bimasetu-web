import {
  CalendarClockIcon,
  LayersIcon,
  RefreshCwIcon,
} from '@animateicons/react/lucide';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/Button';
import { Dropdown } from '../../components/Dropdown';
import { lakh, RenewalHome } from '../../services/renewals';
import ScoreTile from './ScoreTile';

/** Figma 1770:69697: the Renewals heading (month, View list) over the month's three numbers as cards that
    glow and show an icon on hover, then the Ikkat Line (1770:70403). */
export default function RenewalNumbers({
  data,
  onMonth,
  onOpenList,
}: {
  data: RenewalHome;
  onMonth: (month: string) => void;
  onOpenList: () => void;
}) {
  const navigate = useNavigate();
  const { score, crossSell, due30 } = data;
  const monthLabel =
    data.months.find((m) => m.value === data.month)?.label || data.month;
  const tiles = [
    {
      label: `Renewal % · ${monthLabel}`,
      value: score.pct === null ? '-' : `${score.pct}%`,
      hint: score.due
        ? `${score.paid} of ${score.due} renewed`
        : 'No policy expires this month',
      bar: score.pct,
      icon: RefreshCwIcon,
      onOpen: onOpenList,
    },
    {
      label: `Cross-sell · ${monthLabel}`,
      value: String(crossSell.count),
      hint: `${crossSell.previous} in ${crossSell.previousMonth}`,
      icon: LayersIcon,
      onOpen: onOpenList,
    },
    {
      label: 'Due in 30 days',
      value: String(due30.count),
      hint: due30.count
        ? `${lakh(due30.premium)} expiring · ${due30.thisWeek} this week`
        : 'Nothing due in the next 30 days',
      icon: CalendarClockIcon,
      onOpen: () => navigate('/renewals'),
    },
  ];
  const controls = (
    <>
      <Dropdown
        aria-label="Month"
        align="right"
        className="min-w-[200px]"
        value={data.month}
        onChange={onMonth}
        options={data.months}
      />
      <Button size="sm" variant="secondary" onClick={onOpenList}>
        View list
      </Button>
    </>
  );

  return (
    <>
      <section className="flex flex-col gap-3 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 text-lg font-semibold leading-[24.8px] text-[#171630]">
            Renewals
          </h2>
          <div className="flex items-center gap-3">{controls}</div>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {tiles.map((t) => (
            <ScoreTile key={t.label} {...t} />
          ))}
        </div>
      </section>
      {/* on Home the Ikkat Line sits under the numbers, not under the greeting */}
      <div role="separator" aria-hidden className="ikkat-line" />
    </>
  );
}
