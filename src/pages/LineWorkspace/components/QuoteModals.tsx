import {
  Alert,
  Checkbox,
  Form,
  Input,
  InputNumber,
  Modal,
  Radio,
  Select,
  Switch,
  Table,
} from 'antd';
import { Info } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import Button from '../../../components/Button';
import { Chip } from '../../../components/Chips';
import { Checker } from '../../../components/Checker/Checker';
import { useMasters } from '../../../context/AuthContext';
import { LineWorkspace, Quote } from '../../../services/types';
import InsurerBranchSelect, { BranchPick } from './InsurerBranchSelect';
import { fmtDate, inr } from '../../../utils/format';

const current = (line: LineWorkspace) =>
  line.quotes.filter((q) => q.round === line.quoteRound);

/** Quotes of the current round the client has been sent, across every share of the round. */
export const sharedIds = (line: LineWorkspace) =>
  new Set(
    line.qcrs
      .filter((q) => q.version === line.quoteRound)
      .flatMap((q) => q.quoteIds),
  );

/**
 * Record rater quotes (DUA, stage 3). Until the rater is integrated its result is entered
 * here. If no insurer quotes, the line switches once to Non-DUA (PRD §4.2).
 */
export function RaterQuotesModal({
  line,
  open,
  busy,
  manual,
  onClose,
  onSubmit,
}: {
  line: LineWorkspace;
  open: boolean;
  busy: boolean;
  /** QA 18: Re-quote on a Non-DUA opportunity: the insurers' prices entered by hand */
  manual?: boolean;
  onClose: () => void;
  onSubmit: (
    rows: {
      insurerId: number;
      premium?: number;
      declined?: boolean;
      declineReason?: string;
      realtimeIssuance?: boolean;
    }[],
  ) => Promise<boolean>;
}) {
  const masters = useMasters();
  const [form] = Form.useForm();
  useEffect(() => {
    if (open) {
      const existing = current(line).filter((q) =>
        manual ? q.source === 'MANUAL' : q.source !== 'MANUAL',
      );
      form.setFieldsValue({
        rows: existing.length
          ? existing.map((q) => ({
              insurerId: q.insurerId,
              premium: q.premium,
              declined: q.status === 'DECLINED',
              declineReason: q.declineReason,
              realtimeIssuance: q.realtimeIssuance,
            }))
          : [{ declined: false }, { declined: false }, { declined: false }],
      });
    }
  }, [open, line, form, manual]);

  return (
    <Modal
      maskClosable={false}
      open={open}
      onCancel={onClose}
      width={820}
      title={manual ? "Re-quote: enter the insurers' quotes" : "Record the rater's prices"}
      destroyOnHidden
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={busy} onClick={() => form.submit()}>
            Save quotes
          </Button>
        </div>
      }
    >
      <Alert
        className="mb-4"
        type="info"
        showIcon
        message={
          manual
            ? "Enter each insurer and its premium (before GST), or mark it declined. At least one must be priced: the opportunity then moves to Quotes Received and goes on as a DUA one does - send the QCR, record the client's confirmation, payment."
            : "DUA: the rater prices the requirement. Enter each insurer's premium, or mark it declined. If every insurer declines, the opportunity switches to Non-DUA - one way."
        }
      />
      <Form
        form={form}
        onFinish={async (v) => {
          const rows = (v.rows || []).filter((r: any) => r && r.insurerId);
          if (await onSubmit(rows)) onClose();
        }}
      >
        <Form.List name="rows">
          {(fields, { add, remove }) => (
            <>
              {fields.map((f) => (
                <Form.Item key={f.key} noStyle shouldUpdate>
                  {() => {
                    const declined = form.getFieldValue([
                      'rows',
                      f.name,
                      'declined',
                    ]);
                    const insurerId = form.getFieldValue([
                      'rows',
                      f.name,
                      'insurerId',
                    ]);
                    const api = masters.insurers.find(
                      (i) => i.id === insurerId,
                    )?.apiIssuance;
                    return (
                      <div className="mb-2 grid grid-cols-[2fr_1.3fr_auto_auto_auto] items-start gap-2">
                        <Form.Item
                          name={[f.name, 'insurerId']}
                          rules={[{ required: true, message: 'Insurer' }]}
                          className="mb-0"
                        >
                          <Select
                            placeholder="Insurer"
                            options={masters.insurers.map((i) => ({
                              label: i.name,
                              value: i.id,
                            }))}
                            onChange={(id) =>
                              // an insurer with API issuance on the master quotes for instant purchase by default
                              form.setFieldValue(
                                ['rows', f.name, 'realtimeIssuance'],
                                !!masters.insurers.find((i) => i.id === id)
                                  ?.apiIssuance,
                              )
                            }
                          />
                        </Form.Item>
                        {declined ? (
                          <Form.Item
                            name={[f.name, 'declineReason']}
                            className="mb-0"
                          >
                            <Input placeholder="Why declined (optional)" />
                          </Form.Item>
                        ) : (
                          <Form.Item
                            name={[f.name, 'premium']}
                            rules={[
                              {
                                // no clamping: a negative or zero premium is refused, not turned into ₹1
                                validator: (_, v) =>
                                  typeof v === 'number' && v > 0
                                    ? Promise.resolve()
                                    : Promise.reject(new Error('Enter a valid premium')),
                              },
                            ]}
                            className="mb-0"
                          >
                            <InputNumber
                              className="w-full"
                              prefix="₹"
                              placeholder="Premium"
                            />
                          </Form.Item>
                        )}
                        <Form.Item
                          name={[f.name, 'declined']}
                          valuePropName="checked"
                          className="mb-0"
                        >
                          <Checkbox>Declined</Checkbox>
                        </Form.Item>
                        {/* hand-entered quotes (re-quote) are never instant: no switch */}
                        {!manual && (
                          <Form.Item
                            name={[f.name, 'realtimeIssuance']}
                            valuePropName="checked"
                            className="mb-0"
                          >
                            <Switch
                              size="small"
                              disabled={!api || declined}
                              checkedChildren="Instant"
                              unCheckedChildren="Assisted"
                            />
                          </Form.Item>
                        )}
                        <Button
                          size="sm"
                          variant="link-neutral"
                          onClick={() => remove(f.name)}
                        >
                          Remove
                        </Button>
                      </div>
                    );
                  }}
                </Form.Item>
              ))}
              <Button
                size="sm"
                variant="secondary"
                onClick={() => add({ declined: false })}
              >
                Add insurer
              </Button>
            </>
          )}
        </Form.List>
      </Form>
    </Modal>
  );
}

/** BK's comparison PDF has room for three insurers: a QCR (or a share of one) has at most this many quotes. */
export const MAX_QCR_QUOTES = 3;

/** Select quotes and send the QCR (DUA). The "Lowest" marker never reaches the client's copy. */
export function QcrModal({
  line,
  open,
  busy,
  onClose,
  onSubmit,
  more = false,
}: {
  line: LineWorkspace;
  open: boolean;
  busy: boolean;
  onClose: () => void;
  /** Share quotes the client has not been sent yet (after the first QCR of the round). */
  more?: boolean;
  onSubmit: (
    quoteIds: number[],
    how: 'SYSTEM' | 'HAND',
    channel?: string,
  ) => Promise<boolean>;
}) {
  const quoted = useMemo(() => {
    const sent = more ? sharedIds(line) : new Set<number>();
    return current(line).filter(
      (q) => q.status === 'QUOTED' && !q.expired && !sent.has(q.id),
    );
  }, [line, more]);
  const [selected, setSelected] = useState<number[]>([]);
  const [how, setHow] = useState<'SYSTEM' | 'HAND'>('SYSTEM');
  const [channel, setChannel] = useState<string>('WhatsApp');
  useEffect(() => {
    if (open) {
      // the cheapest three (quotes come cheapest first)
      setSelected(quoted.slice(0, MAX_QCR_QUOTES).map((q) => q.id));
      setHow('SYSTEM');
    }
  }, [open, quoted]);
  const lowest = Math.min(...quoted.map((q) => q.premium || Infinity));
  const hasInstant = quoted.some((q) => q.realtimeIssuance);
  return (
    <Modal
      maskClosable={false}
      open={open}
      onCancel={onClose}
      width={720}
      title={
        more
          ? 'Share more quotes with the client'
          : 'Select quotes and send the QCR'
      }
      destroyOnHidden
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={busy}
            disabled={!selected.length || selected.length > MAX_QCR_QUOTES}
            onClick={async () =>
              (await onSubmit(
                selected,
                how,
                how === 'HAND' ? channel : undefined,
              )) && onClose()
            }
          >
            {how === 'HAND'
              ? 'Record it as shared'
              : `Email to ${line.contact?.name || 'the client'}`}
          </Button>
        </div>
      }
    >
      {more && (
        <Alert
          className="mb-3"
          type="info"
          showIcon
          message={`${sharedIds(line).size} quotes already went to the client on QCR v${line.quoteRound}. These have not been sent yet; each share is recorded.`}
        />
      )}
      <Table<Quote>
        className="line-table-wrap"
        size="small"
        rowKey="id"
        pagination={false}
        dataSource={quoted}
        rowSelection={{
          selectedRowKeys: selected,
          columnTitle:
            quoted.length <= MAX_QCR_QUOTES ? (
              <Checker
                checked={selected.length === quoted.length && quoted.length > 0}
                indeterminate={selected.length > 0 && selected.length < quoted.length}
                aria-label="Select all"
                onChange={(next) =>
                  setSelected(next ? quoted.map((q) => q.id).slice(0, MAX_QCR_QUOTES) : [])
                }
              />
            ) : undefined,
          renderCell: (checked, q) => (
            <Checker
              checked={checked}
              disabled={selected.length >= MAX_QCR_QUOTES && !selected.includes(q.id)}
              onChange={(next) =>
                setSelected(
                  next
                    ? [...selected, q.id].slice(0, MAX_QCR_QUOTES)
                    : selected.filter((id) => id !== q.id),
                )
              }
            />
          ),
          onChange: (k) => setSelected((k as number[]).slice(0, MAX_QCR_QUOTES)),
        }}
        columns={[
          {
            title: 'Insurer',
            render: (_, q) => (
              <span>
                {q.insurerName}{' '}
                {hasInstant &&
                  (q.realtimeIssuance ? (
                    <Chip tone="violet">Instant issuance</Chip>
                  ) : (
                    <Chip>Assisted issuance</Chip>
                  ))}
              </span>
            ),
          },
          {
            title: 'Premium',
            render: (_, q) => (
              <span>
                {inr(q.premium)}{' '}
                {q.premium === lowest && (
                  <Chip tone="green">Lowest · internal</Chip>
                )}
              </span>
            ),
          },
          { title: 'Valid until', render: (_, q) => fmtDate(q.validUntil) },
        ]}
      />
      {quoted.length > MAX_QCR_QUOTES && (
        <div className="mt-2 text-xs text-neutral-500">
          Pick up to {MAX_QCR_QUOTES} quotes: the QCR compares three insurers. {selected.length} of{' '}
          {MAX_QCR_QUOTES} picked.
        </div>
      )}
      {!selected.length && (
        <Alert
          className="mt-3"
          type="error"
          showIcon
          message="A QCR with no quotes cannot be sent. Pick at least one."
        />
      )}
      <div className="mt-4">
        <div className="mb-2 text-sm font-medium text-neutral-800">
          How it goes to the client
        </div>
        <Radio.Group value={how} onChange={(e) => setHow(e.target.value)}>
          <Radio value="SYSTEM">Email it from here</Radio>
          <Radio value="HAND">I will send it myself</Radio>
        </Radio.Group>
        {how === 'HAND' && (
          <Select
            className="mt-2 w-48"
            value={channel}
            onChange={setChannel}
            options={['WhatsApp', 'Email', 'In person', 'Other'].map((c) => ({
              label: c,
              value: c,
            }))}
          />
        )}
      </div>
    </Modal>
  );
}

/** Record client confirmation — the buying signal. Expired quotes cannot be confirmed. */
export function ConfirmModal({
  line,
  open,
  busy,
  onClose,
  onSubmit,
}: {
  line: LineWorkspace;
  open: boolean;
  busy: boolean;
  onClose: () => void;
  onSubmit: (quoteId: number, insurerBranch?: BranchPick) => Promise<boolean>;
}) {
  const [branch, setBranch] = useState<BranchPick>({});
  const sent = useMemo(() => {
    const ids = sharedIds(line);
    return current(line).filter((q) => q.status === 'QUOTED' && ids.has(q.id));
  }, [line]);
  const [pick, setPick] = useState<number | null>(null);
  useEffect(() => {
    if (open) setPick(null);
  }, [open]);
  const [branchCount, setBranchCount] = useState<number | null>(null);
  useEffect(() => setBranch({}), [pick]);
  const picked = sent.find((q) => q.id === pick);
  // QA 31: a rater quote or a DUA opportunity through Ops needs the insurer branch (when BK maps any);
  // a digital (instant) purchase gets it filled in by itself
  const digital = !!picked?.realtimeIssuance;
  const branchNeeded = !!picked && !digital && (picked.source === 'RATER' || line.route === 'DUA');
  const branchMissing = branchNeeded && !!branchCount && !branch.vaatunBranchId;
  return (
    <Modal
      maskClosable={false}
      open={open}
      onCancel={onClose}
      title="Record Client Confirmation"
      destroyOnHidden
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={busy}
            disabled={!picked || picked.expired || branchMissing}
            onClick={async () =>
              pick && (await onSubmit(pick, branch.vaatunBranchId ? branch : undefined)) && onClose()
            }
          >
            Confirm
          </Button>
        </div>
      }
    >
      <div className="mb-3 text-sm text-neutral-600">
        They named an insurer and a premium. The confirmed premium is written
        here and not again.
      </div>
      {line.placementCase && !line.placementCase.closedAt && (
        <Alert
          className="mb-3"
          type="info"
          showIcon
          message={`Confirming closes placement case ${line.placementCase.code} (quote selected).`}
        />
      )}
      <Radio.Group
        className="flex flex-col gap-2"
        value={pick}
        onChange={(e) => setPick(e.target.value)}
      >
        {sent.map((q) => (
          <Radio key={q.id} value={q.id} disabled={q.expired}>
            <div className="flex flex-col gap-0">
              <span className="leading-[1.2]">
                <span className="font-medium">{q.insurerName}</span>
                {' · '}{inr(q.premium)}
              </span>
              <span className="text-xs text-neutral-500 leading-none">
                {q.expired
                  ? `expired ${fmtDate(q.validUntil)}`
                  : `valid until ${fmtDate(q.validUntil)}`}
                {q.realtimeIssuance
                  ? ' · instant purchase - the insurer\u2019s own payment link'
                  : ' · payment through Ops'}
              </span>
            </div>
          </Radio>
        ))}
      </Radio.Group>
      {picked && (
        <div className="mt-4">
          {digital ? (
            <div className="text-sm text-neutral-600">
              Insurer branch: filled in by itself for a digital purchase (from{' '}
              {picked.insurerName}'s branch in BK, or from the issued policy).
            </div>
          ) : (
            <>
              <div className="mb-1 text-sm font-medium">
                Insurer branch
                {branchNeeded && branchCount ? (
                  <span className="text-error-600"> *</span>
                ) : (
                  <span className="font-normal text-neutral-500"> - optional</span>
                )}
              </div>
              <InsurerBranchSelect
                lineId={line.id}
                insurerId={picked.insurerId}
                value={branch.vaatunBranchId}
                onChange={setBranch}
                onLoaded={setBranchCount}
              />
            </>
          )}
          {picked.realtimeIssuance && (
            <div className="mt-3 flex gap-2 rounded-lg border border-side-success-border bg-side-success-subtle px-4 py-3">
              <Info size={16} className="mt-0.5 shrink-0 text-side-success" aria-hidden />
              <div>
                <div className="text-sm font-semibold text-side-success">Instant purchase</div>
                <div className="mt-0.5 text-xs text-neutral-700">
                  {`You generate and send ${picked.insurerName}'s payment link from the opportunity. Payment is detected automatically and the policy comes back from the insurer - no payment ticket, no post-purchase ticket.${line.accountProvisional ? ' Account KYC comes first.' : ''}`}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
