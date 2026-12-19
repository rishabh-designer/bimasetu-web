import {
  CalendarCheckIcon,
  CalendarIcon,
  ClockIcon,
  PhoneOffIcon,
  SendIcon,
  TargetIcon,
  ThumbsDownIcon,
  ZapIcon,
  type RadarIconHandle,
} from '@animateicons/react/lucide';
import { Skeleton, Table } from 'antd';
import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar } from '../../components/Avatar';
import PageHeader from '../../components/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { TabSection } from '../Home/HomeTabs';
import AbmTabs from './AbmTabs';
import { useAbmHome } from './operations';

const TILES: { key: string; label: string; tab: string; tint: string; icon: typeof TargetIcon; iconColor: string }[] = [
  { key: 'PROSPECT', label: 'Prospect', tab: 'PROSPECT', tint: '#F4F1FF', icon: TargetIcon, iconColor: '#4100CF' },
  { key: 'MQL', label: 'MQL', tab: 'MQL', tint: '#FFF9E6', icon: ZapIcon, iconColor: '#B98500' },
  { key: 'MEETING_SETUP', label: 'Meeting Set-up', tab: 'MEETING_SETUP', tint: '#F4F1FF', icon: CalendarIcon, iconColor: '#4100CF' },
  { key: 'MEETING_DONE', label: 'Meeting Completed', tab: 'MEETING_DONE', tint: '#EDFAF5', icon: CalendarCheckIcon, iconColor: '#007A5E' },
  { key: 'NC', label: 'Not Connected', tab: 'NC', tint: '#F4F5F6', icon: PhoneOffIcon, iconColor: '#A9ACB1' },
  { key: 'TP', label: 'Time Pending', tab: 'TP', tint: '#FFF9E6', icon: ClockIcon, iconColor: '#B98500' },
  { key: 'NI', label: 'Not Interested', tab: 'NI', tint: '#FEF0EF', icon: ThumbsDownIcon, iconColor: '#CF0000' },
  { key: 'HANDED_OFF', label: 'Handed off', tab: 'HANDED_OFF', tint: '#EDFAF5', icon: SendIcon, iconColor: '#007A5E' },
];

function TileCard({
  label,
  value,
  tint,
  icon: Icon,
  iconColor,
  onClick,
}: {
  label: string;
  value: number;
  tint: string;
  icon: typeof TargetIcon;
  iconColor: string;
  onClick: () => void;
}) {
  const anim = useRef<RadarIconHandle>(null);
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => anim.current?.startAnimation()}
      onMouseLeave={() => anim.current?.stopAnimation()}
      className="relative flex min-w-0 cursor-pointer flex-col items-start gap-1 overflow-hidden rounded-2xl border-[0.5px] border-solid border-side-card p-3 text-left transition-[border-color,box-shadow] duration-150 hover:border-neutral-0 hover:shadow-glow-lg focus-visible:border-neutral-0 focus-visible:shadow-glow-lg focus-visible:outline-none motion-reduce:transition-none"
      style={{ backgroundImage: `linear-gradient(163deg, #FFFFFF 0%, ${tint} 100%)` }}
    >
      <span className="truncate text-[12px] font-medium leading-none text-side-muted">
        {label}
      </span>
      <span className="text-[28px] font-medium leading-none text-side-ink">
        {value.toLocaleString('en-IN')}
      </span>
      <span
        aria-hidden
        className="absolute right-3 top-1/2 grid size-12 -translate-y-1/2 place-items-center"
        style={{ color: iconColor }}
      >
        <Icon ref={anim} size={28} className="flex items-center [&_svg]:[stroke-width:1.5]" />
      </span>
    </button>
  );
}

/** ABM home (pre-sales): where every prospect sits, what is booked, and what needs doing today. */
export default function AbmHomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const op = useAbmHome();
  const h = op.data;
  if (!h) return <Skeleton active />;
  const manager = !!h.team;
  return (
    <>
      <PageHeader
        title={`Hello, ${user?.name.split(' ')[0]}`}
        subtitle={
          manager
            ? 'Your ABM team’s pre-sales journey.'
            : 'Your prospects, from first outreach to hand-off.'
        }
        avatar={user && <Avatar name={user.name} size="lg" />}
        // as on Home, the Ikkat Line sits under the numbers instead
        divider={false}
      />
      {/* the counts per stage stay tiles, in Home's ScoreTile look: each opens Prospects on that stage */}
      <div className="grid grid-cols-2 gap-3 pb-6 md:grid-cols-4">
        {TILES.map((t) => (
          <TileCard
            key={t.key}
            label={t.label}
            value={h.counts[t.key] || 0}
            tint={t.tint}
            icon={t.icon}
            iconColor={t.iconColor}
            onClick={() => navigate(`/prospects?tab=${t.tab}`)}
          />
        ))}
      </div>
      <div role="separator" aria-hidden className="ikkat-line" />

      {/* an overview, not a work list, so it stays above the tabs as an open block */}
      {h.team && (
        <TabSection
          title="The Team"
          count={h.team.length}
          hint="Where each ABM executive's prospects sit"
        >
          <Table
            className="line-table-wrap"
            size="small"
            rowKey="userId"
            pagination={false}
            dataSource={h.team}
            columns={[
              { title: 'ABM executive', dataIndex: 'name' },
              ...TILES.map((t) => ({
                title: t.label,
                render: (_: unknown, r: { counts: Record<string, number> }) =>
                  r.counts[t.key] || 0,
              })),
              { title: 'Total', dataIndex: 'total' },
            ]}
          />
        </TabSection>
      )}

      <AbmTabs h={h} />
      <div className="mt-6 px-3 text-sm font-medium text-side-muted">
        {h.handedThisMonth} handed off this month. New prospects waiting for
        first outreach: {h.fresh.length}.
      </div>
    </>
  );
}
