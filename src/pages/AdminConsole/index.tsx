import {
  BookOpenTextIcon,
  ListChecksIcon,
  RadarIcon,
  RefreshCwIcon,
  TicketIcon,
  type UserShieldIconHandle,
} from '@animateicons/react/lucide';
import { Skeleton } from 'antd';
import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../../components/PageHeader';
import Tiles from './Tiles';
import { useAdminConsole } from './operations';

/** Admin console (PRD §11.1): company-wide counts, tiles into every view and master. */
export default function AdminConsolePage() {
  const { data, loading, stats, views, masters } = useAdminConsole();
  const navigate = useNavigate();
  return (
    <>
      <PageHeader
        title="Admin Console"
        subtitle="Company-wide. You can act on any record directly; the trail records it as the Administrator."
      />
      {loading && !data ? (
        <Skeleton active />
      ) : (
        <>
          <div className="stagger mb-6 grid grid-cols-2 gap-3 md:grid-cols-5">
            {stats.map((s, i) => (
              <StatCard
                key={s.label}
                {...STAT_LOOK[i]}
                label={s.label}
                value={s.value}
              />
            ))}
          </div>
          <Tiles
            title="Operational Views"
            items={views}
            onOpen={navigate}
            grid="grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
          />
          <Tiles
            title="Master Configuration"
            items={masters}
            onOpen={navigate}
            grid="sm:grid-cols-2 md:grid-cols-3"
          />
        </>
      )}
    </>
  );
}

/** Figma 1750:61915: the tint each card fades to, its icon, and its number colour. */
const STAT_LOOK = [
  { tint: '#FFF9E6', icon: BookOpenTextIcon, iconColor: '#B98500' }, // accounts: caution-subtle
  { tint: '#F4F1FF', icon: RadarIcon, iconColor: '#4100CF' }, // open lines: brand-primary-subtle
  { tint: '#F4F5F6', icon: RefreshCwIcon, iconColor: '#A9ACB1' }, // renewals: card-sunken, in progress
  { tint: '#F4F5F6', icon: TicketIcon, iconColor: '#A9ACB1' }, // tickets: card-sunken, in progress
  {
    tint: '#FEF0EF',
    icon: ListChecksIcon,
    iconColor: '#CF0000',
    valueColor: '#CF0000',
  }, // open tasks
];

function StatCard({
  label,
  value,
  tint,
  icon: Icon,
  iconColor,
  valueColor = '#1C1D1F',
}: {
  label: string;
  value: number;
  tint: string;
  icon: typeof RadarIcon;
  iconColor: string;
  valueColor?: string;
}) {
  const anim = useRef<UserShieldIconHandle>(null);
  return (
    <div
      onMouseEnter={() => anim.current?.startAnimation()}
      onMouseLeave={() => anim.current?.stopAnimation()}
      className="stat-card relative flex min-w-0 flex-col gap-1 overflow-hidden rounded-2xl border-[0.5px] border-solid border-side-card p-3"
      style={{
        backgroundImage: `linear-gradient(163deg, #FFFFFF 0%, ${tint} 100%)`,
      }}
    >
      <div className="stat-card-text truncate text-[12px] font-medium leading-none text-side-muted">
        {label}
      </div>
      <div
        className="stat-card-text text-[28px] font-medium leading-none"
        style={{ color: valueColor }}
      >
        {value.toLocaleString('en-IN')}
      </div>
      <span
        aria-hidden
        className="stat-card-icon absolute right-3 top-1/2 size-12 -translate-y-1/2 place-items-center"
        style={{ color: iconColor }}
      >
        <Icon
          ref={anim}
          size={28}
          className="flex items-center [&_svg]:[stroke-width:1.5]"
        />
      </span>
    </div>
  );
}
