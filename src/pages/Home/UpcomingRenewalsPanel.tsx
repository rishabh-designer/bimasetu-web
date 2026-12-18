import { useState } from 'react';
import RenewalTable from '../../components/RenewalTable';
import type { RenewalHome } from '../../services/renewals';
import { PillSwitch, TabSection } from './HomeTabs';

/** Figma 1770:68759: Home's first tab. The day ranges are a pill filter on the right of the title. */
export default function UpcomingRenewalsPanel({
  upcoming,
}: {
  upcoming: RenewalHome['upcoming'];
}) {
  const [key, setKey] = useState(upcoming[0]?.key ?? '');
  const shown = upcoming.find((u) => u.key === key) ?? upcoming[0];
  return (
    <TabSection
      title="Upcoming Renewals"
      controls={
        <PillSwitch
          label="Expiring in"
          value={shown?.key ?? ''}
          onChange={setKey}
          options={upcoming.map((u) => ({
            value: u.key,
            label: `${u.label}(${u.rows.length})`,
          }))}
        />
      }
    >
      <RenewalTable
        rows={shown?.rows ?? []}
        emptyTitle={`No renewal ${shown?.label.toLowerCase() ?? ''}`}
      />
    </TabSection>
  );
}
