import {
  Checkbox,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Skeleton,
  Table,
  Tabs,
  TimePicker,
} from 'antd';
import dayjs from 'dayjs';
import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from '../../components/Button';
import { Chip } from '../../components/Chips';
import PageHeader from '../../components/PageHeader';
import { useAuth, useMasters } from '../../context/AuthContext';
import AbmAssignmentTab from './components/AbmAssignmentTab';
import LeadAssignmentTab from './components/LeadAssignmentTab';
import LeadPriorityTab from './components/LeadPriorityTab';
import RenewalMasterTab from './components/RenewalMasterTab';
import RmAllocationTab from './components/RmAllocationTab';
import TasksMasterTab from './components/TasksMasterTab';
import UsersTab from './components/UsersTab';
import ThresholdsTab from './components/ThresholdsTab';
import VaatunCreditingTab from './components/VaatunCreditingTab';
import { useCalendarSettings } from './operations';

/** The Masters hub (PRD §11.3). Every master is editable in production; changes are audited. */
export default function MastersPage() {
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const tab = params.get('tab') || (user?.role === 'ABM_MGR' ? 'abm' : 'rules');
  const abmTab = {
    key: 'abm',
    label: 'ABM Assignment',
    children: <AbmAssignmentTab />,
  };
  // the ABM manager reads only the ABM master; everyone else sees the full hub
  const items =
    user?.role === 'ABM_MGR'
      ? [abmTab]
      : [
          { key: 'rules', label: 'Tasks', children: <TasksMasterTab /> },
          {
            key: 'calendar',
            label: 'Working Calendar',
            children: <CalendarTab />,
          },
          {
            key: 'leadassign',
            label: 'Lead Assignment',
            children: <LeadAssignmentTab />,
          },
          {
            key: 'leadprio',
            label: 'Lead Prioritisation',
            children: <LeadPriorityTab />,
          },
          ...(['ADMIN', 'MGR', 'RM_HEAD'].includes(user?.role || '')
            ? [
                {
                  key: 'renewal',
                  label: 'Renewal Master',
                  children: <RenewalMasterTab />,
                },
              ]
            : []),
          ...(user?.role === 'ADMIN'
            ? [{ key: 'users', label: 'Users', children: <UsersTab /> }]
            : []),
          ...(user?.role === 'ADMIN' || user?.role === 'RM_HEAD'
            ? [
                {
                  key: 'rmalloc',
                  label: 'RM Allocation',
                  children: <RmAllocationTab />,
                },
              ]
            : []),
          ...(user?.role === 'ADMIN'
            ? [
                abmTab,
                {
                  key: 'settings',
                  label: 'Thresholds',
                  children: <ThresholdsTab />,
                },
                {
                  key: 'reference',
                  label: 'Reference Lists',
                  children: <ReferenceTab />,
                },
                {
                  key: 'vaatun',
                  label: 'Vaatun',
                  children: <VaatunCreditingTab />,
                },
              ]
            : []),
        ];
  return (
    <>
      <PageHeader
        title="Masters"
        subtitle="The configuration every clock, rule and list reads from."
      />
      {/* The hub's sections stay antd Tabs, the page's first level (up to eleven, which antd folds into a menu when
          they overflow). No card: each section sits open under the bar, 12px in and 24px top and bottom, as the
          list pages' stacks do, so the bar's own 16px gap goes. */}
      <Tabs
        activeKey={tab}
        onChange={(k) => setParams({ tab: k })}
        // tabs sit on the right, as everywhere in Setu; antd's own bar is kept because it folds a long row of
        // tabs into a "more" menu
        className="[&>.ant-tabs-nav]:!mb-0 [&_.ant-tabs-nav-wrap]:justify-end"
        items={items.map((i) => ({
          ...i,
          children: <section className="px-3 py-6">{i.children}</section>,
        }))}
      />
    </>
  );
}

const DAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 7, label: 'Sun' },
];

function CalendarTab() {
  const { calendar, saving, isAdmin, saveCalendar } = useCalendarSettings();
  const [form] = Form.useForm();
  useEffect(() => {
    if (calendar.data) {
      form.setFieldsValue({
        ...calendar.data,
        hours: [
          dayjs(calendar.data.workStart, 'HH:mm'),
          dayjs(calendar.data.workEnd, 'HH:mm'),
        ],
        dailyTime: dayjs(calendar.data.dailyTime, 'HH:mm'),
        holidays: calendar.data.holidays.map((h) => ({
          date: dayjs(h.date),
          name: h.name,
        })),
      });
    }
  }, [calendar.data, form]);
  if (calendar.loading && !calendar.data) return <Skeleton active />;
  return (
    <Form
      form={form}
      layout="vertical"
      disabled={!isAdmin}
      onFinish={(v) =>
        saveCalendar({
          workStart: v.hours[0].format('HH:mm'),
          workEnd: v.hours[1].format('HH:mm'),
          workDays: v.workDays,
          timezone: calendar.data!.timezone,
          hourlyMinute: v.hourlyMinute,
          dailyTime: v.dailyTime.format('HH:mm'),
          // only completely blank rows are left out; a half-filled one is stopped by the rules below
          holidays: (v.holidays || [])
            .filter((h: any) => h?.date || h?.name?.trim())
            .map((h: any) => ({
              date: h.date ? h.date.format('YYYY-MM-DD') : null,
              name: (h.name || '').trim(),
            })),
        })
      }
    >
      <div className="grid gap-4 md:grid-cols-2">
        <Form.Item
          name="workDays"
          label="Working days"
          rules={[
            {
              validator: (_, v) =>
                Array.isArray(v) && v.length
                  ? Promise.resolve()
                  : Promise.reject(
                      new Error('Select at least one working day'),
                    ),
            },
          ]}
        >
          <Checkbox.Group options={DAYS} />
        </Form.Item>
        <Form.Item
          name="hours"
          label={`Working hours (${calendar.data?.timezone})`}
          rules={[
            {
              validator: (_, v) =>
                Array.isArray(v) && v[0] && v[1]
                  ? v[1].format('HH:mm') > v[0].format('HH:mm')
                    ? Promise.resolve()
                    : Promise.reject(
                        new Error('The end time must be after the start time'),
                      )
                  : Promise.reject(new Error('Set the working hours')),
            },
          ]}
        >
          <TimePicker.RangePicker format="HH:mm" minuteStep={15} />
        </Form.Item>
        <Form.Item name="hourlyMinute" label="Hourly re-check runs at minute">
          <InputNumber min={0} max={59} />
        </Form.Item>
        <Form.Item name="dailyTime" label="Daily re-check runs at">
          <TimePicker format="HH:mm" minuteStep={15} />
        </Form.Item>
      </div>
      <Form.Item label="Holidays">
        <Form.List name="holidays">
          {(fields, { add, remove }) => (
            <>
              {fields.map((f) => (
                <div key={f.key} className="mb-2 flex gap-2">
                  <Form.Item
                    name={[f.name, 'date']}
                    className="mb-0"
                    dependencies={[['holidays', f.name, 'name']]}
                    rules={[
                      ({ getFieldValue }) => ({
                        validator: (_, value) =>
                          value ||
                          !getFieldValue(['holidays', f.name, 'name'])?.trim()
                            ? Promise.resolve()
                            : Promise.reject(new Error('Pick a date')),
                      }),
                    ]}
                  >
                    <DatePicker />
                  </Form.Item>
                  <Form.Item
                    name={[f.name, 'name']}
                    className="mb-0"
                    dependencies={[['holidays', f.name, 'date']]}
                    rules={[
                      { max: 120, message: 'At most 120 characters' },
                      ({ getFieldValue }) => ({
                        validator: (_, value) =>
                          value?.trim() ||
                          !getFieldValue(['holidays', f.name, 'date'])
                            ? Promise.resolve()
                            : Promise.reject(
                                new Error('Give the holiday a name'),
                              ),
                      }),
                    ]}
                  >
                    <Input className="max-w-xs" placeholder="Name" />
                  </Form.Item>
                  {isAdmin && (
                    <Button
                      size="sm"
                      variant="link-neutral"
                      onClick={() => remove(f.name)}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              ))}
              {isAdmin && (
                <Button size="sm" variant="secondary" onClick={() => add()}>
                  Add holiday
                </Button>
              )}
            </>
          )}
        </Form.List>
      </Form.Item>
      {isAdmin ? (
        <Button type="submit" loading={saving}>
          Save calendar
        </Button>
      ) : (
        <div className="text-xs text-neutral-500">
          Only the Administrator edits the calendar.
        </div>
      )}
    </Form>
  );
}

function ReferenceTab() {
  const m = useMasters();
  return (
    <div className="grid gap-6">
      <Table
        className="line-table-wrap"
        size="small"
        rowKey="id"
        pagination={false}
        dataSource={m.products}
        title={() => <b>Products</b>}
        columns={[
          { title: 'Product', dataIndex: 'name' },
          { title: 'Category', dataIndex: 'category' },
          {
            title: 'Default route',
            render: (_, p) => (p.defaultRoute === 'DUA' ? 'DUA' : 'Non-DUA'),
          },
          {
            title: 'Contractual',
            render: (_, p) => (p.isContractual ? 'Yes - never renews' : '-'),
          },
          {
            title: 'Liability',
            render: (_, p) => (p.isLiability ? 'Yes' : '-'),
          },
          {
            title: 'Question set',
            render: (_, p) =>
              p.questionTemplate || <Chip tone="amber">Not configured</Chip>,
          },
        ]}
      />
      <Table
        className="line-table-wrap"
        size="small"
        rowKey="id"
        pagination={false}
        dataSource={m.insurers}
        title={() => <b>Insurers</b>}
        columns={[
          { title: 'Insurer', dataIndex: 'name' },
          {
            title: 'API issuance',
            render: (_, i) => (i.apiIssuance ? 'Yes' : '-'),
          },
          {
            title: 'Claim settlement ratio',
            dataIndex: 'claimSettlementRatio',
          },
        ]}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <List title="Sources" items={m.sources} />
        <List title="Lost reasons" items={m.reasons.lost} />
        <List title="Park (Time Pending) reasons" items={m.reasons.park} />
        <List title="Disqualification reasons" items={m.reasons.disqualify} />
      </div>
      <Table
        className="line-table-wrap"
        size="small"
        rowKey="position"
        pagination={false}
        dataSource={m.funnelSteps}
        title={() => (
          <b>Lead prioritisation · website drop-off step → priority</b>
        )}
        columns={[
          { title: '#', dataIndex: 'position', width: 50 },
          { title: 'Drop-off step', dataIndex: 'step' },
          { title: 'Priority', dataIndex: 'priority' },
        ]}
      />
      <div className="text-xs text-neutral-500">
        Editing these lists, lead assignment groups and RM allocation arrive
        with phases 3–4.
      </div>
    </div>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-lg border border-neutral-200 p-3">
      <div className="mb-2 text-sm font-semibold">{title}</div>
      <ul className="m-0 list-disc pl-5 text-sm text-neutral-700">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}
