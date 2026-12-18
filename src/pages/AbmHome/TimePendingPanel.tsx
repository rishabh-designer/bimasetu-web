import { useState } from 'react';
import type { AbmHome } from '../../services/types';
import { fmtDate } from '../../utils/format';
import { PillSwitch, TabSection } from '../Home/HomeTabs';
import ProspectRows from './ProspectRows';

/** The ABM home's Time Pending tab. Its months are the second level, so a pill filter on the right of the
    title (as Home's Upcoming Renewals does with its day ranges).

    <TimePendingPanel months={h.timePending} /> */
export interface TimePendingPanelProps {
  months: AbmHome['timePending'];
}

export default function TimePendingPanel({ months }: TimePendingPanelProps) {
  const [key, setKey] = useState(months[0]?.month ?? '');
  const shown = months.find((m) => m.month === key) ?? months[0];
  return (
    <TabSection
      title="Time Pending"
      count={shown?.items.length ?? 0}
      hint="Parked until a follow-up date, by month"
      controls={
        months.length > 0 && (
          <PillSwitch
            label="Follow up in"
            value={shown?.month ?? ''}
            onChange={setKey}
            options={months.map((m) => ({
              value: m.month,
              label: `${m.label}(${m.items.length})`,
            }))}
          />
        )
      }
    >
      <ProspectRows
        items={shown?.items ?? []}
        empty="Nothing parked"
        sub={(p) => `Follow up ${fmtDate(p.tpAt)}`}
      />
    </TabSection>
  );
}
