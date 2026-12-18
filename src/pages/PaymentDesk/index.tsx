import { Alert, App, Form, Input, Modal, Skeleton, Tooltip, Upload } from 'antd';
import { findInsurerLogo } from '../../utils/insurerLogo';
import { InboxOutlined } from '@ant-design/icons';
import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../../components/Button';
import { Chip } from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import { AttachFiles, filesPayload, QueryFileList } from '../../components/QueryFiles';
import paymentDeskService from '../../services/paymentDesk';
import { PaymentDesk, PaymentRequestView } from '../../services/types';
import { errorMessage, fmtDate, inr } from '../../utils/format';
import { ApiError } from '../../utils/getRestClient';
import HomeTabs from '../Home/HomeTabs';
import { readBase64 } from '../LineWorkspace/components/PaymentRequestModals';
import { toast } from '../../components/Toast';
import { FieldTextarea } from '../../components/FieldInput';

type Tab = keyof PaymentDesk;
const TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

/**
 * Payment desk (flow chart, route 1 · Offline): payment requests the owners raised, and every opportunity switched to
 * Ops. To act: send the client the payment details (or ask the owner); Details sent: with the client; Paid or closed:
 * the last 30 days. One row per request. The Administrator runs it for now.
 */
export default function PaymentDeskPage() {
  const [data, setData] = useState<PaymentDesk | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [tab, setTab] = useState<Tab>('TO_ACT');
  const [asking, setAsking] = useState<PaymentRequestView | null>(null);
  const [sending, setSending] = useState<PaymentRequestView | null>(null);

  const load = useCallback(() => {
    paymentDeskService
      .list()
      .then(setData)
      .catch((e) => setError(e));
  }, []);
  useEffect(load, [load]);

  return (
    <>
      <PageHeader
        title="Payment Desk"
        subtitle="Payment requests waiting for Payment Ops to send the client the payment details"
      />
      {error && <Alert type="error" showIcon message={error.message} className="mb-4" />}
      {!data && !error && <Skeleton active />}
      {data && (
        // where the request is: the page's one split, so tabs, on the right as on Home; the list under them, unboxed
        <HomeTabs
          value={tab}
          onChange={(k) => setTab(k as Tab)}
          tabs={[
            { key: 'TO_ACT', label: `To Act(${data.TO_ACT.length})` },
            { key: 'SENT', label: `Details Sent to Client(${data.SENT.length})` },
            { key: 'DONE', label: `Paid or Closed, 30 Days(${data.DONE.length})` },
          ]}
        >
          <section className="flex flex-col gap-3 px-3 py-6">
            <DeskTable rows={data[tab]} tab={tab} onAsk={setAsking} onSend={setSending} />
          </section>
        </HomeTabs>
      )}
      <AskOwnerModal req={asking} onClose={() => setAsking(null)} onDone={load} />
      <SendDetailsModal req={sending} onClose={() => setSending(null)} onDone={load} />
    </>
  );
}

function statusChip(r: PaymentRequestView) {
  switch (r.status) {
    case 'QUERY':
      return r.query?.repliedAt ? <Chip tone="blue">Owner answered</Chip> : <Chip tone="amber">Asked the owner</Chip>;
    case 'WITH_OPS':
      return r.query?.repliedAt ? <Chip tone="blue">Owner answered</Chip> : <Chip>To send</Chip>;
    case 'DETAILS_SENT':
      return <Chip tone="blue">With the client</Chip>;
    case 'PAID':
      return <Chip tone="green">Paid</Chip>;
    default:
      return <Chip>Closed</Chip>;
  }
}

function DeskTable({
  rows,
  tab,
  onAsk,
  onSend,
}: {
  rows: PaymentRequestView[];
  tab: Tab;
  onAsk: (r: PaymentRequestView) => void;
  onSend: (r: PaymentRequestView) => void;
}) {
  const { message } = App.useApp();
  const open = async (r: PaymentRequestView, which: 'proforma' | 'proof') => {
    try {
      const got = await paymentDeskService.fileLink(r.id, which);
      if (got.link) window.open(got.link, '_blank', 'noopener');
      else toast.info('The file is kept in BimaSetu only (BK not connected).');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };
  if (!rows.length)
    return (
      <EmptyState
        title={
          tab === 'TO_ACT'
            ? 'No payment request to act on'
            : tab === 'SENT'
              ? 'No payment details with clients'
              : 'Nothing paid or closed in the last 30 days'
        }
      />
    );
  const COLS = 'grid-cols-[minmax(100px,1fr)_minmax(150px,2fr)_minmax(150px,2fr)_minmax(90px,1fr)_minmax(110px,1fr)_minmax(120px,1fr)_minmax(150px,2fr)_minmax(150px,1.5fr)]';
  const SQ = {'--r':'12px','--r-flat':'7px'} as React.CSSProperties;
  return (
    <div className="-m-2 overflow-x-auto p-2">
      <div role="table" className="flex min-w-[950px] flex-col gap-2">
        <div role="row" style={SQ} className={`squircle grid gap-3 ${COLS} items-center bg-side-bar p-3 text-sm font-semibold leading-[21px] text-side-ink`}>
          <span role="columnheader">Request</span>
          <span role="columnheader">Client</span>
          <span role="columnheader">Opportunities</span>
          <span role="columnheader">Insurer</span>
          <span role="columnheader">Mode - amount</span>
          <span role="columnheader">Owner - {tab === 'TO_ACT' ? 'Raised' : tab === 'SENT' ? 'Sent' : 'Paid'}</span>
          <span role="columnheader">Status</span>
          <span role="columnheader">Actions</span>
        </div>
        {rows.map((r) => (
          <div
            role="row"
            key={r.id}
            style={SQ}
            className={`squircle grid gap-3 ${COLS} items-start border-hairline border-solid border-transparent p-3 transition-[border-color,box-shadow] duration-150 hover:border-neutral-0 hover:bg-neutral-0 hover:shadow-glow`}
          >
            <div role="cell" className="min-w-0 text-sm">
              <Tooltip title={r.switchReason ? `Switched: ${r.switchReason}` : undefined}>
                <div className="inline-block cursor-default font-semibold text-side-ink">{r.code}</div>
              </Tooltip>
            </div>
            <div role="cell" className="min-w-0 text-sm">
              <Tooltip
                title={
                  <div>
                    <div>{r.email}{r.phone ? ` · ${r.phone}` : ''}</div>
                    <div className="mt-0.5 text-neutral-400">PAN and GST: on the account (KYC)</div>
                  </div>
                }
              >
                <Link to={`/accounts/${r.accountId}`} className="font-semibold text-side-cta">
                  {r.businessName}
                </Link>
              </Tooltip>
            </div>
            <div role="cell" className="min-w-0 text-sm">
              {r.lines.map((l) => (
                <div key={l.id} className="mb-1 last:mb-0">
                  <Tooltip title={l.product || undefined}>
                    <Link to={`/opportunities/${l.id}`} className="font-semibold text-side-cta">
                      {l.code}
                    </Link>
                  </Tooltip>
                </div>
              ))}
            </div>
            <div role="cell" className="min-w-0 text-sm">
              <Tooltip title={r.branch || undefined}>
                {(() => {
                  const logo = findInsurerLogo(r.insurer);
                  return logo ? (
                    <img src={logo} alt={r.insurer ?? ''} title={r.insurer ?? undefined} className="h-6 w-auto cursor-default" />
                  ) : (
                    <span className="cursor-default">{r.insurer || '-'}</span>
                  );
                })()}
              </Tooltip>
            </div>
            <div role="cell" className="min-w-0 text-sm">
              {r.modeLabel}
              <div className="text-xs text-side-muted">{inr(r.amount)}</div>
            </div>
            <div role="cell" className="min-w-0 text-sm">
              <div>{r.ownerName}</div>
              <div className="text-xs text-side-muted">{fmtDate(tab === 'TO_ACT' ? r.raisedAt : tab === 'SENT' ? r.sentAt : r.paidAt || r.raisedAt)}</div>
            </div>
            <div role="cell" className="min-w-0">
              <Tooltip
                title={r.query ? (
                  <div className="text-xs">
                    <div>Q: {r.query.question}</div>
                    {r.query.repliedAt && (
                      <div className="mt-1">A: {r.query.reply || 'Files attached'}</div>
                    )}
                  </div>
                ) : undefined}
              >
                {statusChip(r)}
              </Tooltip>
              {r.status === 'DETAILS_SENT' && !r.emailed && (
                <div className="mt-1 text-xs text-warning-600">Not emailed: share the details with the client</div>
              )}
            </div>
            <div role="cell" className="min-w-0 flex flex-col gap-1">
              {r.status === 'WITH_OPS' && (
                <>
                  <Button size="sm" onClick={() => onSend(r)}>
                    Send payment details
                  </Button>
                  <Button size="sm" variant="secondary-neutral" onClick={() => onAsk(r)}>
                    Ask the owner
                  </Button>
                </>
              )}
              {r.details?.hasFile && (
                <Button size="sm" variant="secondary-neutral" onClick={() => open(r, 'proforma')}>
                  Proforma
                </Button>
              )}
              {r.proof && (
                <Button size="sm" variant="secondary-neutral" onClick={() => open(r, 'proof')}>
                  Proof
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AskOwnerModal({
  req,
  onClose,
  onDone,
}: {
  req: PaymentRequestView | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const { message } = App.useApp();
  const [question, setQuestion] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setQuestion('');
    setFiles([]);
  }, [req]);
  return (
    <Modal
      open={!!req}
      title={`Ask the Owner · ${req?.code || ''}`}
      onCancel={onClose}
      okText="Ask"
      okButtonProps={{ disabled: !question.trim() }}
      confirmLoading={busy}
      onOk={async () => {
        setBusy(true);
        try {
          await paymentDeskService.ask(req!.id, question, await filesPayload(files));
          toast.success(`Asked ${req!.ownerName}`);
          onClose();
          onDone();
        } catch (e) {
          toast.error(errorMessage(e));
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="mt-0 text-sm text-neutral-600">
        {req?.ownerName} gets a to-do; one answer covers every opportunity on the request.
      </p>
      <FieldTextarea
        minRows={4}
        maxLength={1000}
        placeholder="What do you need from the owner?"
        value={question}
        onChange={(v) => setQuestion(v)}
      />
      <AttachFiles files={files} onChange={setFiles} />
    </Modal>
  );
}

/**
 * Send payment details: the payment link, the bank details (NEFT / RTGS) or the proforma invoice. The client is
 * emailed and every opportunity on the request moves to Payment Details Shared. Sent details cannot be edited.
 */
function SendDetailsModal({
  req,
  onClose,
  onDone,
}: {
  req: PaymentRequestView | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const { message, modal } = App.useApp();
  const [form] = Form.useForm();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    form.resetFields();
    setFile(null);
    setFileError(null);
  }, [req, form]);
  if (!req) return null;

  const submit = async () => {
    const v = await form.validateFields();
    const body: Record<string, any> = { ...v };
    if (req.mode === 'PROFORMA') {
      if (!file) {
        setFileError('Attach the proforma invoice');
        return;
      }
      Object.assign(body, { fileName: file.name, contentType: file.type, data: await readBase64(file) });
    }
    setBusy(true);
    try {
      const out = await paymentDeskService.send(req.id, body);
      if (out.emailNote) modal.warning({ closable: true, title: 'Details sent, not emailed', content: out.emailNote });
      else toast.success(`Payment details emailed to ${req.email}`);
      onClose();
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={!!req}
      title={`Send Payment Details · ${req.code}`}
      maskClosable={false}
      onCancel={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={busy} onClick={submit}>
            Send to the client
          </Button>
        </div>
      }
    >
      <p className="mt-0 text-sm text-neutral-600">
        {req.modeLabel} · {inr(req.amount)} for {req.businessName} ({req.lines.map((l) => l.code).join(', ')}). Emailed to{' '}
        {req.email}; sent details cannot be edited.
      </p>
      {req.query?.repliedAt && (
        <Alert
          className="mb-3"
          type="info"
          showIcon
          message={`Owner: ${req.query.reply || 'files attached'}`}
          description={
            <>
              Q: {req.query.question}
              {req.lines[0] && (
                <QueryFileList lineId={req.lines[0].id} query={`PAY-${req.id}`} side="reply" files={req.query.replyFiles} />
              )}
            </>
          }
        />
      )}
      <Form form={form} layout="vertical">
        {req.mode === 'PAYMENT_LINK' && (
          <Form.Item
            name="link"
            label="Payment link"
            rules={[{ required: true, pattern: /^https?:\/\/\S+$/i, message: 'Paste the payment link' }]}
          >
            <Input />
          </Form.Item>
        )}
        {req.mode === 'NEFT_RTGS' && (
          <>
            <Form.Item name="accountName" label="Account name" rules={[{ required: true, whitespace: true }]}>
              <Input maxLength={200} />
            </Form.Item>
            <Form.Item name="bank" label="Bank" rules={[{ required: true, whitespace: true }]}>
              <Input maxLength={200} />
            </Form.Item>
            <div className="grid grid-cols-2 gap-3">
              <Form.Item
                name="accountNumber"
                label="Account number"
                rules={[{ required: true, pattern: /^\d{6,20}$/, message: '6 to 20 digits' }]}
              >
                <Input maxLength={20} />
              </Form.Item>
              <Form.Item
                name="ifsc"
                label="IFSC"
                rules={[{ required: true, pattern: /^[A-Za-z]{4}0[A-Za-z0-9]{6}$/, message: 'A valid IFSC' }]}
              >
                <Input maxLength={11} />
              </Form.Item>
            </div>
          </>
        )}
        {req.mode === 'PROFORMA' && (
          <>
            <Form.Item name="number" label="Proforma invoice number" rules={[{ required: true, whitespace: true }]}>
              <Input maxLength={60} />
            </Form.Item>
            <Upload.Dragger
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              maxCount={1}
              beforeUpload={(f) => {
                if (!TYPES.includes(f.type)) setFileError('A PDF, PNG, JPG or WEBP');
                else if (f.size > 10 * 1024 * 1024) setFileError('Up to 10 MB');
                else {
                  setFile(f);
                  setFileError(null);
                }
                return false;
              }}
              onRemove={() => setFile(null)}
              fileList={file ? [{ uid: '1', name: file.name, status: 'done' as const }] : []}
            >
              <p className="ant-upload-drag-icon m-0">
                <InboxOutlined />
              </p>
              <p className="m-0 text-sm">Proforma invoice · PDF or image, up to 10 MB</p>
            </Upload.Dragger>
            {fileError && <div className="mt-1 text-xs text-error-600">{fileError}</div>}
          </>
        )}
      </Form>
    </Modal>
  );
}
