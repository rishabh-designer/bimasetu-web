import { Alert, App, Form, Input, Modal, Skeleton, Upload } from 'antd';
import { InboxOutlined } from '@ant-design/icons';
import { useCallback, useEffect, useState } from 'react';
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
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="text-left text-xs font-medium text-neutral-500">
            <th className="px-3 py-2">Request</th>
            <th className="px-3 py-2">Client</th>
            <th className="px-3 py-2">Opportunities</th>
            <th className="px-3 py-2">Insurer</th>
            <th className="px-3 py-2">Mode · amount</th>
            <th className="px-3 py-2">Owner</th>
            <th className="px-3 py-2">{tab === 'TO_ACT' ? 'Raised' : tab === 'SENT' ? 'Sent' : 'Paid'}</th>
            <th className="px-3 py-2">Status</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-0 border-t border-solid border-neutral-100 align-top">
              <td className="px-3 py-2">
                <div className="font-semibold">{r.code}</div>
                {r.switchReason && <div className="text-xs text-neutral-500">Switched: {r.switchReason}</div>}
              </td>
              <td className="px-3 py-2">
                <Link to={`/accounts/${r.accountId}`} className="text-primary-400">
                  {r.businessName}
                </Link>
                <div className="text-xs text-neutral-500">
                  {r.email}
                  {r.phone ? ` · ${r.phone}` : ''}
                </div>
                <div className="text-xs text-neutral-400">PAN and GST: on the account (KYC)</div>
              </td>
              <td className="px-3 py-2">
                {r.lines.map((l) => (
                  <div key={l.id}>
                    <Link to={`/opportunities/${l.id}`} className="text-primary-400">
                      {l.code}
                    </Link>{' '}
                    <span className="text-xs text-neutral-500">{l.product}</span>
                  </div>
                ))}
              </td>
              <td className="px-3 py-2">
                {r.insurer || '-'}
                {r.branch && <div className="text-xs text-neutral-500">{r.branch}</div>}
              </td>
              <td className="px-3 py-2">
                {r.modeLabel}
                <div className="text-xs text-neutral-500">{inr(r.amount)}</div>
              </td>
              <td className="px-3 py-2">{r.ownerName}</td>
              <td className="px-3 py-2">{fmtDate(tab === 'TO_ACT' ? r.raisedAt : tab === 'SENT' ? r.sentAt : r.paidAt || r.raisedAt)}</td>
              <td className="px-3 py-2">
                {statusChip(r)}
                {r.query && (
                  <div className="mt-1 max-w-[220px] text-xs text-neutral-600">
                    Q: {r.query.question}
                    {r.lines[0] && (
                      <QueryFileList lineId={r.lines[0].id} query={`PAY-${r.id}`} side="question" files={r.query.questionFiles} />
                    )}
                    {r.query.repliedAt && (
                      <div className="mt-1 text-neutral-900">
                        A: {r.query.reply || <span className="text-neutral-500">Files attached</span>}
                        {r.lines[0] && (
                          <QueryFileList lineId={r.lines[0].id} query={`PAY-${r.id}`} side="reply" files={r.query.replyFiles} />
                        )}
                      </div>
                    )}
                  </div>
                )}
                {r.status === 'DETAILS_SENT' && !r.emailed && (
                  <div className="mt-1 text-xs text-warning-600">Not emailed: share the details with the client</div>
                )}
              </td>
              <td className="whitespace-nowrap px-3 py-2">
                {r.status === 'WITH_OPS' && (
                  <div className="flex flex-col gap-1">
                    <Button size="sm" onClick={() => onSend(r)}>
                      Send payment details
                    </Button>
                    <Button size="sm" variant="secondary-neutral" onClick={() => onAsk(r)}>
                      Ask the owner
                    </Button>
                  </div>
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
              </td>
            </tr>
          ))}
        </tbody>
      </table>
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
