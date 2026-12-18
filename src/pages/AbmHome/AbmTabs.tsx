import dayjs from 'dayjs';
import type { AbmHome } from '../../services/types';
import { fmtDateTime } from '../../utils/format';
import { DnpDots } from '../Prospects';
import HomeTabs, { HomeTab, TabSection } from '../Home/HomeTabs';
import ProspectRows from './ProspectRows';
import TimePendingPanel from './TimePendingPanel';

/** The ABM home's lists under Home's right-aligned tab bar, in the order the ABM works a prospect.

    <AbmTabs h={op.data} /> */
export interface AbmTabsProps {
  h: AbmHome;
}

export default function AbmTabs({ h }: AbmTabsProps) {
  const now = dayjs();
  const today = now.startOf('day');
  const tabs: HomeTab[] = [
    {
      key: 'meetings',
      label: 'Consultations Booked',
      // a booked consultation whose time has passed still waits to be marked done
      alert: h.meetings.some(
        (p) => p.meetingAt && dayjs(p.meetingAt).isBefore(now),
      ),
      panel: (
        <TabSection
          title="Consultations Booked"
          count={h.meetings.length}
          hint="Meetings set up, with when and how"
        >
          <ProspectRows
            items={h.meetings}
            empty="No consultations booked"
            sub={(p) => `${fmtDateTime(p.meetingAt)} · ${p.meetingMode || ''}`}
          />
        </TabSection>
      ),
    },
    {
      key: 'handoff',
      label: 'Ready to Hand Off',
      panel: (
        <TabSection
          title="Ready to Hand Off"
          count={h.toHandOff.length}
          hint="At Meeting Completed, with the product discussed"
        >
          <ProspectRows
            items={h.toHandOff}
            empty="Nothing at Meeting Completed"
            sub={(p) => p.productName || 'Meeting completed'}
          />
        </TabSection>
      ),
    },
    {
      key: 'book',
      label: 'Book the Consultation',
      panel: (
        <TabSection
          title="Book the Consultation"
          count={h.toBook.length}
          hint="Waiting for a consultation to be booked"
        >
          <ProspectRows
            items={h.toBook}
            empty="Nothing waiting for a booking"
            sub={(p) => p.stageName}
          />
        </TabSection>
      ),
    },
    {
      key: 'nc',
      label: 'Not Connected',
      panel: (
        <TabSection
          title="Not Connected"
          count={h.notConnected.length}
          hint="Not reached yet, with the calls not picked up (DNP)"
        >
          <ProspectRows
            items={h.notConnected}
            empty="Everyone is reachable"
            sub={(p) => (
              <>
                DNP {p.dnp}
                <DnpDots n={p.dnp} />
              </>
            )}
          />
        </TabSection>
      ),
    },
    {
      key: 'tp',
      label: 'Time Pending',
      // a follow-up date has gone by
      alert: h.timePending.some((m) =>
        m.items.some((p) => p.tpAt && dayjs(p.tpAt).isBefore(today)),
      ),
      panel: <TimePendingPanel months={h.timePending} />,
    },
    {
      key: 'reprospect',
      label: 'To Re-prospect',
      panel: (
        <TabSection
          title="To Re-prospect"
          count={h.reprospect.length}
          hint="Contacts to replace, and why"
        >
          <ProspectRows
            items={h.reprospect}
            empty="No contacts to replace"
            sub={(p) => p.reprospect}
          />
        </TabSection>
      ),
    },
  ];
  return <HomeTabs tabs={tabs} />;
}
