import { Alert, App, DatePicker, Select, Skeleton, Table } from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../../components/Button';
import Card from '../../components/Card';
import { Chip } from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import placementService, { PlacementReport } from '../../services/placement';
import { errorMessage, workingDuration, toTitleCase } from '../../utils/format';
import { ApiError } from '../../utils/getRestClient';
import { toast } from '../../components/Toast';

type Count = { code: string; label: string; count: number };

const pct = (n: number, d: number) => (d ? `${Math.round((n * 100) / d)}%` : '-');

function Metric({ label, value, tone }: { label: string; value: number | string; tone?: 'green' | 'red' | 'amber' }) {
  const color = tone === 'green' ? 'text-success-600' : tone === 'red' ? 'text-error-600' : tone === 'amber' ? 'text-warning-700' : 'text-neutral-900';
  return (
    <div>
      <div className="text-xs text-neutral-500">{label}</div>
      <div className={`text-xl font-semibold ${color}`}>{value}</div>
    </div>
  );
}

/** Horizontal bars, one per row, scaled to the largest. */
function Bars({ rows, tone = 'primary', empty }: { rows: Count[]; tone?: 'primary' | 'red'; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  if (!rows.length) return <div className="text-sm text-neutral-500">{empty || 'Nothing here.'}</div>;
  return (
    <div className="flex flex-col gap-2">
      {rows.map((r) => (
        <div key={r.code} className="flex items-center gap-3 text-sm">
          <div className="w-40 shrink-0 text-neutral-700">{r.label}</div>
          <div className="h-2 flex-1 rounded-full bg-neutral-100">
            <div
              className={`h-2 rounded-full ${tone === 'red' ? 'bg-error-500' : 'bg-primary-400'}`}
              style={{ width: `${(r.count * 100) / max}%` }}
            />
          </div>
          <div className="w-10 text-right font-medium tabular-nums">{r.count}</div>
        </div>
      ))}
    </div>
  );
}

/**
 * Placement reports (PRD 9, design: Placement reports): pipeline, SLA, funnel and insurer outcomes for the reader's
 * cases; the Placement Head also gets the Team section and can narrow everything to one executive.
 */
export default function PlacementReportsPage() {
  const navigate = useNavigate();
  const { message } = App.useApp();
  const [range, setRange] = useState<[Dayjs, Dayjs]>([dayjs().subtract(29, 'day'), dayjs()]);
  const [assigneeId, setAssigneeId] = useState<number | undefined>();
  const [data, setData] = useState<PlacementReport | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const params = { from: range[0].format('YYYY-MM-DD'), to: range[1].format('YYYY-MM-DD'), assigneeId };
  const [people, setPeople] = useState<{ id: number; name: string }[]>([]);

  const load = useCallback(() => {
    setError(null);
    placementService
      .reports(params)
      .then((d) => {
        setData(d);
        if (d.teamReport && !assigneeId)
          setPeople(d.teamReport.people.filter((p) => p.id !== null).map((p) => ({ id: p.id as number, name: p.name })));
      })
      .catch(setError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.from, params.to, assigneeId]);
  useEffect(load, [load]);

  const download = async () => {
    setBusy(true);
    try {
      const f = await placementService.reportsCsv(params);
      const url = URL.createObjectURL(new Blob([f.body], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = f.fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const t = data?.teamReport;
  return (
    <>
      <PageHeader
        title="Placement Reports"
        subtitle={data?.team ? 'Every placement case, or one executive’s' : 'Your placement cases'}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {data?.team && (
              <Select
                allowClear
                placeholder="Whole team"
                className="w-48"
                value={assigneeId}
                onChange={setAssigneeId}
                options={people.map((p) => ({ label: p.name, value: p.id }))}
              />
            )}
            <DatePicker.RangePicker
              allowClear={false}
              format="DD MMM YYYY"
              value={range}
              disabledDate={(d) => d.isAfter(dayjs(), 'day')}
              onChange={(v) => v && v[0] && v[1] && setRange([v[0], v[1]])}
            />
            <Button size="sm" variant="secondary-neutral" loading={busy} onClick={download}>
              Download CSV
            </Button>
            <Button size="sm" variant="tertiary-neutral" onClick={() => navigate('/placement')}>
              Back to the workbench
            </Button>
          </div>
        }
      />
      {error && <Alert type="error" showIcon className="mb-4" message={error.message} />}
      {!data && !error && <Skeleton active />}
      {data && (
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <h3 className="mb-3 text-sm-sb text-neutral-900">Placement Pipeline</h3>
              <div className="mb-4 grid grid-cols-4 gap-3">
                <Metric label="Active now" value={data.pipeline.active} />
                <Metric label="Closed in range" value={data.pipeline.closed} />
                <Metric label="Quote selected" value={data.pipeline.quoteSelected} tone="green" />
                <Metric label="No appetite · lost" value={`${data.pipeline.noAppetite} · ${data.pipeline.lost}`} />
              </div>
              <Bars rows={data.pipeline.byStage} />
            </Card>
            <Card>
              <h3 className="mb-3 text-sm-sb text-neutral-900">SLA (Open Cases, Placement’s Own Clocks)</h3>
              <div className="mb-4 grid grid-cols-4 gap-3">
                <Metric label="Within SLA" value={data.sla.within} tone="green" />
                <Metric label="Breached" value={data.sla.breached} tone="red" />
                <Metric label="Under an hour left" value={data.sla.underHour} tone="amber" />
                <Metric label="Median SLA used" value={data.sla.medianUsedPct === null ? '-' : `${data.sla.medianUsedPct}%`} />
              </div>
              <div className="mb-2 text-xs font-medium text-neutral-500">Breaches by stage</div>
              <Bars rows={data.sla.breachesByStage} tone="red" empty="No Placement-owned breaches right now." />
              <div className="mt-3 text-xs text-neutral-500">
                Time waiting on the RM, the client or insurers is left out: those clocks have their own owners.
              </div>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <h3 className="mb-3 text-sm-sb text-neutral-900">Open Cases by Age</h3>
              <Bars rows={data.sla.ageing} />
            </Card>
            <Card>
              <h3 className="mb-3 text-sm-sb text-neutral-900">Quote Collection Ageing</h3>
              <Bars rows={data.sla.quoteCollectionAgeing} />
              <div className="mt-2 text-xs text-neutral-500">Days in market or quote review.</div>
            </Card>
            <Card>
              <h3 className="mb-3 text-sm-sb text-neutral-900">QCR Release Ageing</h3>
              <Bars rows={data.sla.qcrReleaseAgeing} />
              <div className="mt-2 text-xs text-neutral-500">Days in QCR draft.</div>
            </Card>
          </div>

          <Card>
            <h3 className="mb-1 text-sm-sb text-neutral-900">Placement Funnel</h3>
            <div className="mb-3 text-xs text-neutral-500">Cases opened in the range and how far each got.</div>
            {data.funnel[0].count ? (
              <div className="flex flex-col gap-2">
                {data.funnel.map((s) => (
                  <div key={s.code} className="flex items-center gap-3 text-sm">
                    <div className="w-64 shrink-0 text-neutral-700">{s.label}</div>
                    <div className="h-3 flex-1 rounded bg-neutral-100">
                      <div className="h-3 rounded bg-primary-400" style={{ width: `${s.pct}%` }} />
                    </div>
                    <div className="w-24 text-right tabular-nums">
                      <b>{s.count}</b> <span className="text-neutral-500">{s.pct}%</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title="No cases opened in this range" />
            )}
          </Card>

          <Card>
            <h3 className="mb-1 text-sm-sb text-neutral-900">Insurer Outcomes</h3>
            <div className="mb-3 text-xs text-neutral-500">Threads on the cases opened in the range.</div>
            <Table
              className="line-table-wrap"
              size="small"
              rowKey="id"
              pagination={data.insurers.length > 20 ? { pageSize: 20 } : false}
              dataSource={data.insurers}
              locale={{ emptyText: 'No insurer was approached in this range.' }}
              columns={[
                { title: 'Insurer', dataIndex: 'name' },
                { title: 'Approached', dataIndex: 'approached', align: 'right' },
                { title: 'Responded', align: 'right', render: (_, i) => `${i.responded} · ${pct(i.responded, i.approached)}` },
                { title: 'Quoted', align: 'right', render: (_, i) => `${i.quoted} · ${pct(i.quoted, i.approached)}` },
                { title: 'Usable', align: 'right', render: (_, i) => `${i.usable} · ${pct(i.usable, i.approached)}` },
                { title: 'Declined', align: 'right', render: (_, i) => `${i.declined} · ${pct(i.declined, i.approached)}` },
                { title: 'Clarification', align: 'right', render: (_, i) => `${i.clarification} · ${pct(i.clarification, i.approached)}` },
                { title: 'In a QCR', dataIndex: 'inQcr', align: 'right' },
                { title: 'Selected', dataIndex: 'selected', align: 'right' },
                {
                  title: 'Avg response',
                  align: 'right',
                  render: (_, i) => (i.avgResponseHours === null ? '-' : `${i.avgResponseHours} h`),
                },
              ]}
            />
          </Card>

          {t && (
            <>
              <h2 className="mt-2 text-base font-semibold text-neutral-900">Team</h2>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Card>
                  <Metric label="QCRs released" value={t.qcrsReleased} />
                </Card>
                <Card>
                  <Metric label="Early releases" value={`${t.earlyReleases} · ${pct(t.earlyReleases, t.qcrsReleased)}`} tone="amber" />
                </Card>
                <Card>
                  <Metric label="No appetite rate" value={`${t.noAppetiteRatePct}%`} />
                </Card>
                <Card>
                  <Metric label="Assignments and reassignments" value={t.assignments} />
                </Card>
              </div>
              <Card>
                <h3 className="mb-3 text-sm-sb text-neutral-900">Workload by Executive</h3>
                <Table
                  className="line-table-wrap"
                  size="small"
                  rowKey={(p) => String(p.id)}
                  pagination={false}
                  dataSource={t.people}
                  columns={[
                    { title: 'Executive', dataIndex: 'name' },
                    { title: 'Open', dataIndex: 'open', align: 'right' },
                    {
                      title: 'Breached',
                      align: 'right',
                      render: (_, p) => (p.breached ? <span className="font-semibold text-error-600">{p.breached}</span> : 0),
                    },
                    { title: 'Escalated', dataIndex: 'escalated', align: 'right' },
                    { title: 'Waiting on the RM', dataIndex: 'awaitingRm', align: 'right' },
                    { title: 'Closed in range', dataIndex: 'closed', align: 'right' },
                    { title: 'Quote selected', dataIndex: 'quoteSelected', align: 'right' },
                    { title: 'No appetite', dataIndex: 'noAppetite', align: 'right' },
                  ]}
                />
              </Card>
              <div className="grid gap-4 lg:grid-cols-3">
                <Card>
                  <h3 className="mb-3 text-sm-sb text-neutral-900">Escalated Cases</h3>
                  {t.escalated.length ? (
                    t.escalated.map((e) => (
                      <div key={e.caseId} className="border-0 border-b border-solid border-neutral-100 py-2 text-sm">
                        <Link to={`/placement/cases/${e.caseId}`} className="font-semibold text-primary-400">
                          {e.code}
                        </Link>{' '}
                        <Chip tone="red">{e.overdueMins ? `${workingDuration(e.overdueMins)} over` : 'Escalated'}</Chip>
                        <div className="text-xs text-neutral-500">
                          {toTitleCase(e.accountName)} · {e.stageLabel} · {e.assigneeName || 'Unassigned'}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-sm text-neutral-500">Nothing escalated right now.</div>
                  )}
                </Card>
                <Card>
                  <h3 className="mb-3 text-sm-sb text-neutral-900">Business Type and Products</h3>
                  <Bars rows={t.businessMix.map((m) => ({ code: m.code, label: m.code === 'RENEWAL' ? 'Renewal' : 'New', count: m.count }))} />
                  <div className="mt-4" />
                  <Bars rows={t.products.map((m) => ({ code: m.name, label: m.name, count: m.count }))} />
                </Card>
                <Card>
                  <h3 className="mb-3 text-sm-sb text-neutral-900">Inbound Insurer Mail</h3>
                  <Bars
                    rows={t.inboundMail.map((m) => ({
                      code: m.status,
                      label: m.status.charAt(0) + m.status.slice(1).toLowerCase().replace(/_/g, ' '),
                      count: m.count,
                    }))}
                    empty="No inbound mail in this range."
                  />
                  <div className="mt-2 text-xs text-neutral-500">Applied straight away, through Manual Review, or dismissed.</div>
                </Card>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
