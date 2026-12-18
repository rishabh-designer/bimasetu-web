import { Skeleton, Tabs } from 'antd';
import clsx from 'clsx';
import { CopyIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Button from '../../components/Button';
import { Toast } from '../../components/Toast';
import Card from '../../components/Card';
import { Chip } from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import { usePageCrumb } from '../../context/PageCrumbContext';
import LineTable from '../../components/LineTable';
import { Stepper } from '../../components/Stepper';
import { ProspectDetail } from '../../services/types';
import { fmtDate, fmtDateTime, toTitleCase } from '../../utils/format';
import ProspectModals from './components/ProspectModals';
import { useProspect, useProspectMeta } from './operations';
import { PathLine } from '../../components/PathLine';

const TONE: Record<string, { border: string; tint: string }> = {
  amber:   { border: 'border-warning-300', tint: '#fff7e8' },
  blue:    { border: 'border-primary-100', tint: '#f6f3fe' },
  red:     { border: 'border-error-300',   tint: '#ffeded' },
  neutral: { border: 'border-neutral-200', tint: '#f6f7f9' },
  violet:  { border: 'border-primary-100', tint: '#f4f1ff' },
  green:   { border: 'border-success-200', tint: '#eef9e8' },
};

/** The ABM prospect page (v75): stage track, where it sits, the next action, contacts, activity, reschedules, hand-off. */
export default function ProspectDetailPage() {
  const id = Number(useParams().id);
  const op = useProspect(id);
  const meta = useProspectMeta();
  const p = op.data;
  usePageCrumb(p?.code);
  if (op.error)
    return <EmptyState title="Prospect not found" body={op.error.message} />;
  if (!p || !meta.data) return <Skeleton active />;

  return (
    <>
      <PathLine
        label="Prospect path"
        className="mb-1"
        items={[{ label: 'Prospects', to: '/prospects' }, { label: p.code }]}
      />
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="m-0 text-d-xs-sb text-primary-400">
            {toTitleCase(p.company)}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-neutral-600">
            <span>{p.code}</span>
            <Chip tone={p.tone} dot>
              {p.placeName}
              {p.bucket === 'NC' ? ` · DNP ${p.dnp}` : ''}
            </Chip>
            {p.reprospect && <Chip tone="amber">To re-prospect</Chip>}
            <span>· Owned by {p.ownerName}</span>
            {p.industry && <span>· {p.industry}</span>}
          </div>
        </div>
        <div className="flex gap-2">
          {p.can.work && (
            <Button
              size="sm"
              variant="secondary-neutral"
              onClick={() => op.setForm({ action: 'CONTACTS' })}
            >
              Contacts
            </Button>
          )}
          {p.can.reassign && (
            <Button
              size="sm"
              variant="secondary-neutral"
              onClick={() => op.setForm({ action: 'REASSIGN' })}
            >
              Reassign
            </Button>
          )}
        </div>
      </div>

      <Card>
        <Track p={p} />
        <div
          className={clsx(
            'mt-4 flex items-start gap-4 rounded-3xl border px-4 py-3',
            (TONE[p.nextAction.tone] || TONE.neutral).border,
          )}
          style={{
            backgroundImage: `linear-gradient(163deg, #FFFFFF 50%, ${(TONE[p.nextAction.tone] || TONE.neutral).tint} 100%)`,
          }}
        >
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-neutral-500">
              Next action
            </div>
            <div className="mt-3 text-lg-sb leading-none text-neutral-900">
              {p.nextAction.text}
              {p.stage === 'MEETING_SETUP' && p.meetingAt && !p.bucket
                ? ` · ${fmtDateTime(p.meetingAt)}`
                : ''}
              {p.bucket === 'TP' && p.tpAt ? ` until ${fmtDate(p.tpAt)}` : ''}
            </div>
            {p.nextAction.why && (
              <div className="mt-3 text-sm leading-none text-neutral-600">
                {p.nextAction.why}
              </div>
            )}
          </div>
          {p.nextAction.actions.length > 0 && (
            <div className="flex shrink-0 flex-wrap gap-2 self-end">
              {p.nextAction.actions.map((a, i) => (
                <Button
                  key={a.code}
                  size="sm"
                  variant={i === 0 ? 'primary' : 'secondary'}
                  disabled={op.busy}
                  onClick={() => op.setForm({ action: a.code })}
                >
                  {a.label}
                </Button>
              ))}
            </div>
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <Tabs
              className="bk-tabs"
              items={[
                {
                  key: 'activity',
                  label: 'Activity',
                  children: <Trail p={p} />,
                },
                ...(p.opportunities.length || p.stage === 'HANDED_OFF'
                  ? [
                      {
                        key: 'handoff',
                        label: `Handed Off(${p.opportunities.length})`,
                        children: (
                          <LineTable
                            lines={p.opportunities}
                            columns={[
                              'account',
                              'product',
                              'stage',
                              'status',
                              'owner',
                            ]}
                            emptyTitle="No opportunities"
                            emptyBody="The opportunities created at hand-off show here with their live stage."
                          />
                        ),
                      },
                    ]
                  : []),
                {
                  key: 'resched',
                  label: `Reschedules(${p.reschedules.length})`,
                  children: p.reschedules.length ? (
                    <ol className="m-0 list-none p-0">
                      {p.reschedules.map((r, i) => (
                        <li
                          key={i}
                          className="border-b border-neutral-100 py-2 text-sm last:border-none"
                        >
                          {fmtDateTime(r.fromAt)} → <b>{fmtDateTime(r.toAt)}</b>
                          <div className="text-xs text-neutral-500">
                            {r.why || 'No reason given'} · changed{' '}
                            {fmtDateTime(r.at)}
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <EmptyState
                      title="No reschedules"
                      body="Every change to a booked consultation is kept here."
                    />
                  ),
                },
              ]}
            />
          </Card>
        </div>
        <div>
          <ContactsCard p={p} />
          <Card>
            <div className="mb-3 text-md-sb text-neutral-900">Details</div>
            <Kv k="Product of interest" v={p.productName} />
            <Kv
              k="Renewal of current policy"
              v={p.renewalDate ? fmtDate(p.renewalDate) : null}
            />
            <Kv k="Data source" v={p.dataSource} />
            <Kv k="Added" v={fmtDate(p.createdAt)} />
            {p.meetingAt && (
              <Kv
                k="Consultation"
                v={`${fmtDateTime(p.meetingAt)} · ${p.meetingMode}${p.meetingWhere ? ` · ${p.meetingWhere}` : ''}`}
              />
            )}
            {p.bucket === 'NI' && (
              <Kv
                k="Closed"
                v={`${p.closeReason} · ${fmtDate(p.closedAt)} · ${p.closedByName || 'System'}`}
              />
            )}
            {p.handedAt && (
              <Kv
                k="Handed off"
                v={`${fmtDate(p.handedAt)} · ${p.handedByName}`}
              />
            )}
            {p.customer && (
              <Kv
                k={
                  p.customer.isCustomer
                    ? 'Existing customer'
                    : 'Matching account'
                }
                v={
                  <Link to={`/accounts/${p.customer.accountId}`}>
                    {p.customer.name} · {p.customer.ownerName}
                  </Link>
                }
              />
            )}
            {p.mom && (
              <Kv
                k="Meeting notes"
                v={<span className="whitespace-pre-line">{p.mom}</span>}
              />
            )}
          </Card>
        </div>
      </div>

      <ProspectModals
        p={p}
        meta={meta.data}
        form={op.form}
        busy={op.busy}
        run={op.run}
        onClose={() => op.setForm(null)}
        onOpen={(f) => op.setForm(f)}
      />
    </>
  );
}

/** The prospect's stages, as the same BimaNetra stepper the opportunity uses. A stage parked in a bucket
 *  (e.g. Time Pending) is the current step, with the bucket named beside it. */
function Track({ p }: { p: ProspectDetail }) {
  return (
    <Stepper
      label="Prospect stages"
      steps={p.stageTrack.map((s) => ({
        key: s.code,
        label:
          s.state === 'parked' && p.bucketName
            ? `${s.name} · ${p.bucketName}`
            : s.name,
        state:
          s.state === 'done'
            ? 'done'
            : s.state === 'todo'
              ? 'upcoming'
              : 'current',
        tip:
          s.state === 'done'
            ? 'passed'
            : s.state === 'todo'
              ? 'not reached yet'
              : s.state === 'parked'
                ? `parked${p.bucketName ? ` in ${p.bucketName}` : ''}`
                : 'here now',
      }))}
    />
  );
}

function Trail({ p }: { p: ProspectDetail }) {
  if (!p.activity.length) return <EmptyState title="No activity yet" />;
  return (
    <ol className="m-0 list-none p-0">
      {p.activity.map((a) => (
        <li
          key={a.id}
          className="flex gap-3 border-b border-neutral-100 py-3 last:border-none"
        >
          <span className="mt-0.5 w-20 shrink-0 text-xs font-medium uppercase tracking-wide text-neutral-400">
            {a.channel || (a.isSystem ? 'System' : 'Note')}
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-neutral-900">
              {a.title}
            </div>
            {a.detail && (
              <div className="mt-0.5 text-xs text-neutral-600">{a.detail}</div>
            )}
            {a.note && (
              <div className="mt-1 whitespace-pre-line rounded bg-neutral-50 px-2 py-1 text-xs text-neutral-700">
                {a.note}
              </div>
            )}
            <div className="mt-1 text-xs text-neutral-400">
              {a.isSystem ? 'System' : a.actorName} · {fmtDateTime(a.at)}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

function ContactsCard({ p }: { p: ProspectDetail }) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    const contacts = [p.poc1, p.poc2].filter(Boolean) as ProspectDetail['poc1'][];
    const text = contacts
      .map((c) =>
        [c.name, c.mobile, c.designation, c.email].filter(Boolean).join(' · '),
      )
      .join('\n');
    navigator.clipboard.writeText(text).then(() => setCopied(true));
  };

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between text-md-sb text-neutral-900">
        <span>Contacts</span>
        <button
          type="button"
          onClick={copy}
          title="Copy contacts"
          className="focus-ring flex shrink-0 cursor-pointer items-center justify-center rounded border-none bg-transparent p-0.5 text-neutral-400 transition-colors hover:text-neutral-700"
        >
          <CopyIcon size={13} />
        </button>
      </div>
      <Contact label="Primary POC" c={p.poc1} />
      {p.poc2 && <Contact label="Secondary POC" c={p.poc2} />}
      {copied && (
        <Toast
          message="Contact copied"
          variant="neutral"
          duration={4000}
          onClose={() => setCopied(false)}
        />
      )}
    </Card>
  );
}

function Contact({ label, c }: { label: string; c: ProspectDetail['poc1'] }) {
  return (
    <div className="mb-3 last:mb-0">
      <div className="text-xs text-neutral-500">{label}</div>
      <div className="text-sm font-semibold text-neutral-900">{c.name}</div>
      <div className="text-xs text-neutral-600">
        {c.mobile}
        {c.designation ? ` · ${c.designation}` : ''}
        {c.email ? ` · ${c.email}` : ''}
      </div>
    </div>
  );
}

function Kv({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="mb-2 last:mb-0">
      <div className="text-xs text-neutral-500">{k}</div>
      <div className="text-sm text-neutral-900">{v || '-'}</div>
    </div>
  );
}
