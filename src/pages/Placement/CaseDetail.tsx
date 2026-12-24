import { AppstoreOutlined, ArrowRightOutlined, ClockCircleOutlined, StarFilled, UserOutlined } from '@ant-design/icons';
import { Alert, App, Collapse, Descriptions, Select, Skeleton, Tabs, Timeline } from 'antd';
import clsx from 'clsx';
import dayjs from 'dayjs';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { usePageCrumb } from '../../context/PageCrumbContext';
import Button from '../../components/Button';
import { Chip } from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import placementService, { PlacementCaseDetail, RfqSnapshot, RfqVersionFile } from '../../services/placement';
import { errorMessage, fmtDate, fmtDateTime, inr, toTitleCase } from '../../utils/format';
import { ApiError, downloadAuthenticatedFile, openAuthenticatedFile } from '../../utils/getRestClient';
import { Panel, WaitingChip } from './common';
import MarketPanel from './MarketPanel';
import QuotesPanel, { MandatePanel } from './QuotesPanel';
import { slaSpan, STAGE_TONE, TYPE_LABEL } from './QueueTable';
import ReviewPanel from './ReviewPanel';
import { toast } from '../../components/Toast';

const STAGE_ORDER = [
  'RFQ_REVIEW',
  'AWAITING_RM',
  'INSURER_SELECTION',
  'MARKET',
  'QUOTE_REVIEW',
  'QCR_DRAFT',
  'QCR_RELEASED',
  'CLOSED',
];
const STAGE_SHORT: Record<string, string> = {
  RFQ_REVIEW: 'RFQ review',
  AWAITING_RM: 'Awaiting RM',
  INSURER_SELECTION: 'Insurers',
  MARKET: 'Market',
  QUOTE_REVIEW: 'Quote review',
  QCR_DRAFT: 'QCR draft',
  QCR_RELEASED: 'QCR released',
  CLOSED: 'Closed',
};

/**
 * The case page (/placement/cases/:id) as the prototype's ticket: a header (client, product, RM, placement manager,
 * target premium), a left rail (the clock, the next action, the mandate) and tabs, so each part of the work has its
 * own place. It opens on the tab of the next action; ?tab= deep-links one.
 */
function CasePage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const [c, setC] = useState<PlacementCaseDetail | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [assignee, setAssignee] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [pdfBusy, setPdfBusy] = useState<number | null>(null);

  const load = useCallback(() => {
    placementService
      .getCase(Number(id))
      .then((d) => {
        setC(d);
        setAssignee(d.assigneeId);
      })
      .catch(setError);
  }, [id]);
  useEffect(load, [load]);
  // the shell's breadcrumb names the case, so the page has no second one of its own
  usePageCrumb(c?.code);

  const downloadPdf = async (versionNo: number) => {
    if (!c) return;
    setPdfBusy(versionNo);
    try {
      await downloadAuthenticatedFile(placementService.rfqPdfUrl(c.id, versionNo), `${c.code}-RFQ-V${versionNo}.pdf`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPdfBusy(null);
    }
  };

  const openFile = async (fileId: number) => {
    if (!c) return;
    try {
      await openAuthenticatedFile(placementService.rfqFileUrl(c.id, fileId));
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const downloadUpload = async (u: { id: number; name: string }) => {
    if (!c) return;
    try {
      await downloadAuthenticatedFile(placementService.rfqUploadUrl(c.id, u.id), u.name);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const assign = async () => {
    if (!c || !assignee) return;
    setSaving(true);
    try {
      const d = await placementService.assign(c.id, assignee, c.version);
      setC(d);
      toast.success(`Assigned to ${d.assigneeName}`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  if (error) return <Alert type="error" showIcon message={error.message} />;
  if (!c) return <Skeleton active />;
  const at = STAGE_ORDER.indexOf(c.stage === 'REVISION_REQUESTED' ? 'QCR_RELEASED' : c.stage);
  const next = nextAction(c);
  const marketOpen = c.stage === 'INSURER_SELECTION' || c.panelLocked;
  const tab = (TAB_KEYS as string[]).includes(params.get('tab') || '') ? (params.get('tab') as CaseTab) : next.tab;
  const setTab = (t: CaseTab) => {
    const p = new URLSearchParams(params);
    p.set('tab', t);
    setParams(p, { replace: true });
  };
  const notYet = (title: string, body: string) => (
    <div className="pt-2">
      <EmptyState title={title} body={body} />
    </div>
  );

  const tabs: { key: CaseTab; label: React.ReactNode; children: React.ReactNode }[] = [
    {
      key: 'overview',
      label: 'Overview',
      children: (
        <div className="flex flex-col gap-4">
          <Panel title="Ticket Workflow" extra={<span className="text-sm text-neutral-500">Ticket age: {ticketAge(c.openedAt)}</span>}>
            <div className="grid grid-cols-4 gap-2 md:grid-cols-8">
              {STAGE_ORDER.map((s, i) => (
                <div key={s} className="min-w-0">
                  <div
                    className={clsx(
                      'h-1 rounded-full',
                      i < at ? 'bg-success-500' : i === at ? (c.stage === 'CLOSED' ? 'bg-neutral-400' : 'bg-warning-500') : 'bg-neutral-200',
                    )}
                  />
                  <div className={clsx('mt-2 truncate text-xs', i === at ? 'font-semibold text-neutral-900' : 'text-neutral-500')}>
                    {STAGE_SHORT[s]}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 text-sm text-neutral-600">
              {c.stageLabel} · {c.outcomeLabel || c.statusLabel}
              {c.stage === 'REVISION_REQUESTED' ? ' · revision requested by the RM' : ''}
            </div>
          </Panel>
          <Panel title={c.manual ? 'Ticket details' : 'From the RM'}>
            <Descriptions column={2} size="small">
              <Descriptions.Item label="RM">{c.rmName}</Descriptions.Item>
              <Descriptions.Item label="Business">{TYPE_LABEL[c.businessType] || c.businessType}</Descriptions.Item>
              {!c.manual && <Descriptions.Item label="Expected premium">{inr(c.rmDetails.expectedPremium)}</Descriptions.Item>}
              <Descriptions.Item label="Target premium" span={c.manual ? 2 : 1}>
                {inr(c.rmDetails.targetPremium)}
              </Descriptions.Item>
              {!c.manual && (
                <Descriptions.Item label="Insurers the RM suggests" span={2}>
                  {c.rmDetails.insurers?.length ? c.rmDetails.insurers.map((i) => i.name).join(', ') : '-'}
                </Descriptions.Item>
              )}
              <Descriptions.Item label="Note" span={2}>
                {c.rmDetails.note || '-'}
              </Descriptions.Item>
            </Descriptions>
          </Panel>
        </div>
      ),
    },
    {
      key: 'rfq',
      label: (
        <TabLabel n={c.rmQueries.filter((q) => q.waiting).length} hint="questions waiting on the RM">
          RFQ
        </TabLabel>
      ),
      children: (
        <div className="flex flex-col gap-4">
          <ReviewPanel c={c} onChange={setC} part="rfq" />
          <Panel title={`RFQ · ${c.rfqVersions.length} Version${c.rfqVersions.length === 1 ? '' : 's'}`}>
            <Collapse
              defaultActiveKey={c.rfqVersions.length ? [String(c.rfqVersions[0].versionNo)] : []}
              items={c.rfqVersions.map((v) => ({
                key: String(v.versionNo),
                label: v.snapshot.manual
                  ? `RFQ V${v.versionNo} · opened by hand · ${fmtDateTime(v.receivedAt)}`
                  : `RFQ V${v.versionNo} · ${v.snapshot.rfqCode || c.rfqCode || ''} customer version ${v.rfqVersion} · received ${fmtDateTime(v.receivedAt)}`,
                // a manual ticket has no digital RFQ to print
                extra: v.snapshot.manual ? null : (
                  // a click on the button must not open or close the panel
                  <span onClick={(e) => e.stopPropagation()}>
                    <Button
                      size="sm"
                      variant="link-neutral"
                      loading={pdfBusy === v.versionNo}
                      onClick={() => downloadPdf(v.versionNo)}>
                      Download PDF
                    </Button>
                  </span>
                ),
                children: v.snapshot.manual ? (
                  <ManualRfq snapshot={v.snapshot} onDownload={downloadUpload} />
                ) : (
                  <RfqAnswers snapshot={v.snapshot} files={v.files || []} onOpen={openFile} />
                ),
              }))}
            />
          </Panel>
        </div>
      ),
    },
    {
      key: 'insurers',
      label: c.panelLocked ? 'Insurer Threads' : 'Insurer Selection',
      children: (
        <MarketPanel
          c={c}
          onChange={setC}
          part="threads"
          empty={notYet('Insurers come after the RFQ review', 'Once the RFQ is complete you pick the insurers here and send it to market.')}
        />
      ),
    },
    {
      key: 'quotes',
      label: 'Quotes & QCR',
      children: (
        <QuotesPanel
          c={c}
          onChange={setC}
          empty={notYet('No quotes yet', 'Quotes show here as insurers send them, then the QCR you build from the usable ones.')}
        />
      ),
    },
    {
      key: 'mail',
      label: 'Mail Trail',
      children: marketOpen ? (
        <MarketPanel c={c} onChange={setC} part="mail" empty={notYet('No mail yet', 'Mail with insurers shows here once the RFQ goes to market.')} />
      ) : (
        notYet('No mail yet', 'Mail with insurers shows here once the RFQ goes to market.')
      ),
    },
    {
      key: 'audit',
      label: 'Audit Trail',
      children: (
        <Panel title={`Audit Trail · ${c.events.length} Event${c.events.length === 1 ? '' : 's'}`}>
          <Timeline
            items={c.events.map((e) => ({
              children: (
                <div>
                  <div className="text-sm font-medium">{e.title}</div>
                  {e.detail && <div className="text-xs text-neutral-600">{e.detail}</div>}
                  <div className="text-xs text-neutral-400">
                    {fmtDateTime(e.at)}
                    {e.by ? ` · ${e.by}` : ''}
                  </div>
                </div>
              ),
            }))}
          />
        </Panel>
      ),
    },
    {
      key: 'manage',
      label: 'Manage',
      children: (
        <div className="flex flex-col gap-4">
          <Panel title="Placement">
            <div className="text-sm">
              {c.assigneeName ? (
                <>
                  With <span className="font-semibold">{c.assigneeName}</span>
                </>
              ) : (
                <Chip tone="amber">Unassigned</Chip>
              )}
            </div>
            {c.canAssign && c.stage !== 'CLOSED' && (
              <div className="mt-3 flex max-w-lg gap-2">
                <Select
                  className="flex-1"
                  value={assignee ?? undefined}
                  placeholder="Assign to"
                  onChange={setAssignee}
                  options={c.people.map((p) => ({ value: p.id, label: p.head ? `${p.name} (Head)` : p.name }))}
                />
                <Button size="sm" loading={saving} disabled={!assignee || assignee === c.assigneeId} onClick={assign}>
                  Assign
                </Button>
              </div>
            )}
          </Panel>
          <ReviewPanel c={c} onChange={setC} part="manage" />
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="mb-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="m-0 text-[2rem] font-bold leading-tight tracking-[-0.4px] text-primary-400">{c.code}</h1>
              {c.mandateState === 'SIGNED' && (
                <Chip tone="amber">
                  <StarFilled className="text-xs" /> Exclusive mandate
                </Chip>
              )}
              <Chip tone={STAGE_TONE[c.stage]} dot>
                {c.stage === 'CLOSED' && c.outcomeLabel ? `Closed · ${c.outcomeLabel}` : c.stageLabel}
              </Chip>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-neutral-600">
              <span className="inline-flex items-center gap-1.5">
                <UserOutlined className="text-neutral-400" />
                <span className="font-medium text-neutral-900">{toTitleCase(c.accountName)}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <AppstoreOutlined className="text-neutral-400" />
                {c.productName}
              </span>
              <span>
                RM: <span className="font-semibold text-neutral-900">{c.rmName}</span>
              </span>
              <span>
                Placement manager:{' '}
                {c.assigneeName ? (
                  <span className="font-semibold text-neutral-900">{c.assigneeName}</span>
                ) : (
                  <span className="font-semibold text-warning-700">Unassigned</span>
                )}
              </span>
              <span>
                Target premium: <span className="font-semibold text-neutral-900">{inr(c.rmDetails.targetPremium)}</span>
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <Chip dot className="bg-neutral-0">
              {TYPE_LABEL[c.businessType] || c.businessType}
            </Chip>
            <Button size="sm" variant="secondary-neutral" onClick={() => navigate(`/opportunities/${c.lineId}`)}>
              {/* the case is named by its opportunity ID, so the button need not repeat it */}
              {c.lineCode === c.code ? 'Open opportunity' : `Opportunity ${c.lineCode}`}
            </Button>
          </div>
        </div>
        <div role="separator" aria-hidden className="ikkat-line" />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="flex flex-col gap-4 lg:sticky lg:top-4">
          <SlaCard c={c} />
          <div className="rounded-xl border border-solid border-neutral-200 bg-neutral-0 p-4">
            <div className="text-[10px] text-neutral-500">Next action</div>
            <div className="mt-1 text-sm font-semibold text-neutral-900">{next.text}</div>
            {next.go && tab !== next.tab && (
              <Button size="sm" className="mt-3 w-full" icon={<ArrowRightOutlined />} onClick={() => setTab(next.tab)}>
                Go there
              </Button>
            )}
          </div>
          <MandatePanel c={c} onChange={setC} />
        </div>
        <div className="min-w-0">
          <Tabs
            className="bk-tabs"
            activeKey={tab}
            onChange={(k) => setTab(k as CaseTab)}
            destroyOnHidden
            items={tabs.map((t) => ({ key: t.key, label: t.label, children: t.children }))}
          />
        </div>
      </div>
    </>
  );
}

type CaseTab = 'overview' | 'rfq' | 'insurers' | 'quotes' | 'mail' | 'audit' | 'manage';
const TAB_KEYS: CaseTab[] = ['overview', 'rfq', 'insurers', 'quotes', 'mail', 'audit', 'manage'];

/** What the desk does next on this case, and the tab where it is done (the page opens there). */
function nextAction(c: PlacementCaseDetail): { text: string; tab: CaseTab; go: boolean } {
  if (c.permissions.take) return { text: 'No one has this case yet: take it, or the Head assigns it', tab: 'manage', go: true };
  switch (c.stage) {
    case 'RFQ_REVIEW':
      return { text: 'Review the RFQ: set the risk tier, ask the RM, or mark it complete', tab: 'rfq', go: true };
    case 'AWAITING_RM':
      return { text: 'Waiting on the RM’s answers to your questions', tab: 'rfq', go: true };
    case 'INSURER_SELECTION':
      return { text: 'Pick the insurers and send the RFQ to market', tab: 'insurers', go: true };
    case 'MARKET':
      return { text: 'Collect quotes: follow up insurers and answer their questions', tab: 'insurers', go: true };
    case 'QUOTE_REVIEW':
      return { text: 'Review the quotes that came in', tab: 'quotes', go: true };
    case 'QCR_DRAFT':
      return { text: c.permissions.reviewQcr ? 'Review the QCR before it goes to the RM' : 'Build the QCR and release it to the RM', tab: 'quotes', go: true };
    case 'QCR_RELEASED':
      return { text: 'Awaiting the client’s decision via the RM', tab: 'quotes', go: true };
    case 'REVISION_REQUESTED':
      return { text: 'The RM asked for a revision: ask insurers to revise', tab: 'quotes', go: true };
    default:
      return { text: c.outcomeLabel ? `Closed: ${c.outcomeLabel}` : 'Closed', tab: 'overview', go: false };
  }
}

/** "Today" / "1 Day" / "N Days" since the case opened. */
function ticketAge(at: string) {
  const days = dayjs().startOf('day').diff(dayjs(at).startOf('day'), 'day');
  return days <= 0 ? 'Today' : `${days} Day${days === 1 ? '' : 's'}`;
}

/** A tab label with a small count of what waits there. */
function TabLabel({ n, hint, children }: { n: number; hint: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {children}
      {n > 0 && (
        <span title={`${n} ${hint}`} className="rounded-full bg-warning-50 px-1.5 text-xs font-semibold text-warning-700">
          {n}
        </span>
      )}
    </span>
  );
}

/** The ticket's clock as the prototype's Stage Timeline card: time left or over, the target, who it waits on. */
function SlaCard({ c }: { c: PlacementCaseDetail }) {
  const clock = c.clock;
  const internal = clock?.ownerType === 'INTERNAL' && clock.remainingMins !== null;
  const left = clock?.remainingMins ?? null;
  const over = internal && left !== null && left < 0;
  const head =
    c.stage === 'CLOSED'
      ? 'Closed'
      : !clock
        ? 'No clock'
        : !internal
          ? 'On hold'
          : over
            ? `${slaSpan(-(left as number))} over`
            : `${slaSpan(left as number)} left`;
  return (
    <div
      className={clsx(
        'rounded-xl border border-solid p-4',
        over ? 'border-error-200 bg-gradient-to-b from-error-50 to-neutral-0' : 'border-neutral-200 bg-neutral-0',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-neutral-500">Ticket stage timeline</span>
        {c.stage !== 'CLOSED' && <WaitingChip waitingOn={c.waitingOn} />}
      </div>
      <div
        className={clsx(
          'mt-1 text-xl font-bold',
          over ? 'text-error-600' : internal && (left as number) < 60 ? 'text-warning-700' : 'text-neutral-900',
        )}
      >
        {head}
      </div>
      <div className={clsx('my-2 h-0.5 rounded-full', over ? 'bg-error-500' : internal ? 'bg-primary-400' : 'bg-neutral-200')} />
      {clock && (
        <div className="flex flex-col gap-1 text-xs text-neutral-600">
          <span>
            {clock.slaId}
            {clock.touchpoint ? ` · ${clock.touchpoint}` : ''}
          </span>
          {clock.dueAt && (
            <span className="inline-flex items-center gap-1">
              <ClockCircleOutlined /> {over ? 'Was due' : 'Due'} {fmtDateTime(clock.dueAt)}
            </span>
          )}
          {!internal && c.stage !== 'CLOSED' && <span>The desk’s clock waits while the case is with the RM or insurers.</span>}
          {c.escalatedAt && <span className="text-error-600">Escalated to the Placement Head {fmtDateTime(c.escalatedAt)}</span>}
        </div>
      )}
      {c.stage === 'CLOSED' && c.closedAt && <div className="text-xs text-neutral-600">Closed {fmtDateTime(c.closedAt)}</div>}
    </div>
  );
}

/** One value by its question or column type, as the RFQ form and its PDF show it. */
function cellText(type: string | undefined, v: unknown): string {
  if (v === null || v === undefined || v === '') return '';
  if (v === true || v === 'yes') return 'Yes';
  if (v === false || v === 'no') return 'No';
  const n = Number(String(v).replace(/,/g, ''));
  switch (type) {
    case 'currency':
      return Number.isFinite(n) ? inr(n) : String(v);
    case 'number':
      return Number.isFinite(n) ? n.toLocaleString('en-IN') : String(v);
    case 'percent':
      return `${v}%`;
    case 'date':
      return fmtDate(String(v));
    default:
      return String(v);
  }
}

/** A table answer as a small grid: the filled rows only, cells keyed c0, c1… by column; fixed rows keep their labels. */
function TableAnswer({ q, rows }: { q: any; rows: unknown }) {
  const cols: { name: string; type?: string }[] = q.tableColumns || [];
  const fixed: string[] = q.tableRows || [];
  const filled = (Array.isArray(rows) ? rows : [])
    .map((r: any, i: number) => ({ label: fixed.length ? fixed[i] || '' : `${i + 1}`, cells: cols.map((c, j) => cellText(c.type, r?.[`c${j}`])) }))
    .filter((r) => r.cells.some((c) => c !== ''));
  if (!filled.length) return <>-</>;
  return (
    <table className="w-full border-collapse text-xs">
      <thead>
        <tr className="text-left text-neutral-500">
          <th className="border border-solid border-neutral-200 px-2 py-1 font-medium">{fixed.length ? '' : '#'}</th>
          {cols.map((c, j) => (
            <th key={j} className="border border-solid border-neutral-200 px-2 py-1 font-medium">
              {c.name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {filled.map((r, i) => (
          <tr key={i}>
            <td className="border border-solid border-neutral-200 px-2 py-1 text-neutral-600">{r.label}</td>
            {r.cells.map((c, j) => (
              <td key={j} className="border border-solid border-neutral-200 px-2 py-1">
                {c || '-'}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A non-table answer as text by its question type (address lines, choices, yes/no, money, dates). */
function answerText(q: any, v: unknown): string {
  if (q.answerType === 'address' && v && typeof v === 'object' && !Array.isArray(v)) {
    const a = v as Record<string, string>;
    return [a.line, [[a.city, a.state].filter(Boolean).join(', '), a.pin].filter(Boolean).join(' ')].filter(Boolean).join(', ') || '-';
  }
  if (Array.isArray(v)) return v.map((x) => cellText(q.answerType, x)).filter(Boolean).join(', ') || '-';
  if (v && typeof v === 'object') return show(v);
  return cellText(q.answerType, v) || '-';
}

function show(v: unknown): string {
  if (v === null || v === undefined || v === '') return '-';
  if (Array.isArray(v)) return v.map((x) => (x && typeof x === 'object' && 'name' in x ? String((x as any).name) : show(x))).join(', ');
  if (typeof v === 'object') return JSON.stringify(v);
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  return String(v);
}

function fileSize(n: number | null) {
  if (!n) return '';
  return n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

/** A manual ticket's RFQ: the Excel the desk attached and/or the link, and what the desk entered. */
function ManualRfq({ snapshot, onDownload }: { snapshot: RfqSnapshot; onDownload: (u: { id: number; name: string }) => void }) {
  const exp = snapshot.expiringPolicy;
  return (
    <div className="flex flex-col gap-2 text-sm">
      {(snapshot.uploads || []).map((u) => (
        <div key={u.id}>
          <span className="text-neutral-500">RFQ Excel </span>
          <a className="text-primary-400" onClick={() => onDownload(u)}>
            {u.name}
          </a>
          <span className="ml-2 text-xs text-neutral-500">{fileSize(u.size)}</span>
        </div>
      ))}
      {snapshot.rfqLink && (
        <div>
          <span className="text-neutral-500">RFQ link </span>
          <a className="break-all text-primary-400" href={snapshot.rfqLink} target="_blank" rel="noopener noreferrer">
            {snapshot.rfqLink}
          </a>
        </div>
      )}
      <div className="text-neutral-600">
        {snapshot.businessType || 'New'}
        {exp?.insurer ? ` · with ${exp.insurer}` : ''}
        {exp?.expiry ? ` · renews ${exp.expiry}` : ''}
      </div>
      <div className="text-xs text-neutral-500">Nothing is read from the RFQ: insurers get the Excel and the link as they are.</div>
    </div>
  );
}

function RfqAnswers({ snapshot, files, onOpen }: { snapshot: RfqSnapshot; files: RfqVersionFile[]; onOpen: (fileId: number) => void }) {
  const answers = snapshot.answers || {};
  const qs = (snapshot.questions || []) as any[];
  const rows = qs.filter((q) => answers[q.questionId] !== undefined);
  const fileLink = (f: { id: number; name: string }) => (
    <a key={f.id} className="mr-3 text-primary-400" onClick={() => onOpen(f.id)}>
      {f.name}
    </a>
  );
  const cell = (q: any) => {
    const v = answers[q.questionId];
    const own = files.filter((f) => f.questionId === q.questionId);
    if (q.answerType === 'file') return own.length ? own.map(fileLink) : show(v);
    if (q.answerType === 'table') return <TableAnswer q={q} rows={v} />;
    return answerText(q, v);
  };
  return (
    <>
      <div className="mb-3">
        <div className="mb-1 text-xs font-medium text-neutral-500">Documents uploaded on the RFQ</div>
        {files.length ? (
          <ul className="m-0 list-none p-0 text-sm">
            {files.map((f) => (
              <li key={f.id} className="py-0.5">
                {fileLink(f)}
                <span className="text-xs text-neutral-500">
                  {[f.question, fileSize(f.size)].filter(Boolean).join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="text-sm text-neutral-500">None on this version.</div>
        )}
      </div>
      {snapshot.expiringPolicy && (
        <div className="mb-3 text-sm text-neutral-600">
          Renews {snapshot.expiringPolicy.number || 'a policy'} with {snapshot.expiringPolicy.insurer || '-'}, expiring{' '}
          {snapshot.expiringPolicy.expiry || '-'}, premium {inr(snapshot.expiringPolicy.premium)}
        </div>
      )}
      {!rows.length ? (
        <div className="text-sm text-neutral-500">No answers on this version.</div>
      ) : (
        <table className="w-full border-collapse text-sm">
          <tbody>
            {rows.map((q) =>
              q.answerType === 'table' ? (
                // a grid needs the full width: the question above it
                <tr key={q.questionId} className="border-0 border-t border-solid border-neutral-100 align-top">
                  <td colSpan={2} className="py-1.5">
                    <div className="mb-1 text-neutral-600">{q.label || q.questionId}</div>
                    {cell(q)}
                  </td>
                </tr>
              ) : (
                <tr key={q.questionId} className="border-0 border-t border-solid border-neutral-100 align-top">
                  <td className="w-1/2 py-1.5 pr-3 text-neutral-600">{q.label || q.questionId}</td>
                  <td className="py-1.5">{cell(q)}</td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      )}
    </>
  );
}

export default function PlacementCasePage() {
  const { id } = useParams();
  // stepping to another case starts the page afresh: no data, draft or error carries over from the last one
  return <CasePage key={id} />;
}
