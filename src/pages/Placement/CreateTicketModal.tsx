import { Alert, App, DatePicker, Form, Input, InputNumber, Modal, Radio, Select, Upload, AutoComplete } from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import { useEffect, useRef, useState } from 'react';
import Button from '../../components/Button';
import placementService, { PlacementPerson, TicketOpportunity } from '../../services/placement';
import { errorMessage, toTitleCase } from '../../utils/format';
import { toast } from '../../components/Toast';
import { FieldTextarea } from '../../components/FieldInput';

const BUSINESS = [
  { value: 'NEW', label: 'New' },
  { value: 'RENEWAL', label: 'Renewal' },
  { value: 'ROLLOVER', label: 'Rollover' },
] as const;

type Business = (typeof BUSINESS)[number]['value'];

interface Values {
  businessType?: Business;
  renewalDate?: Dayjs | null;
  incumbentInsurer?: string;
  urgency: 'HIGH' | 'MEDIUM' | 'LOW';
  targetPremium?: number | null;
  rfqLink?: string;
  note?: string;
  assigneeId?: number;
}

/**
 * A ticket opened by hand, when the RFQ came outside BimaSetu (prototype: Create ticket). The desk picks the client's
 * open Non-DUA opportunity, which gives the product and the RM, and attaches the RFQ Excel and/or a link. Nothing is
 * read from the RFQ: the Excel and the link go to insurers as they are. After creating, the new ticket opens.
 */
export default function CreateTicketModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (caseId: number) => void;
}) {
  const { message } = App.useApp();
  const [form] = Form.useForm<Values>();
  const [search, setSearch] = useState('');
  const [options, setOptions] = useState<TicketOpportunity[]>([]);
  const [searching, setSearching] = useState(false);
  const [people, setPeople] = useState<PlacementPerson[]>([]);
  const [insurers, setInsurers] = useState<string[]>([]);
  const [picked, setPicked] = useState<TicketOpportunity | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const business = Form.useWatch('businessType', form);
  const renewalDate = Form.useWatch('renewalDate', form);
  const rfqLink = Form.useWatch('rfqLink', form);

  useEffect(() => {
    if (!open) return;
    placementService
      .ticketOpportunities('')
      .then((d) => setPeople(d.people))
      .catch(() => setPeople([]));
    placementService
      .insurers()
      .then((rows) => setInsurers(rows.map((r) => r.name)))
      .catch(() => setInsurers([]));
  }, [open]);

  // the client search: by name, client code or opportunity ID, after a pause in typing
  useEffect(() => {
    window.clearTimeout(timer.current);
    if (search.trim().length < 2) {
      setOptions(picked ? [picked] : []);
      return;
    }
    timer.current = window.setTimeout(() => {
      setSearching(true);
      placementService
        .ticketOpportunities(search.trim())
        .then((d) => setOptions(d.opportunities))
        .catch((e) => toast.error(errorMessage(e)))
        .finally(() => setSearching(false));
    }, 300);
    return () => window.clearTimeout(timer.current);
  }, [search, picked, message]);

  const reset = () => {
    form.resetFields();
    setPicked(null);
    setFile(null);
    setSearch('');
    setOptions([]);
  };

  const pick = (lineId: number) => {
    const o = options.find((x) => x.lineId === lineId) || null;
    setPicked(o);
    if (!o) return;
    form.setFieldsValue({
      businessType: o.businessType,
      renewalDate: o.renewalDate ? dayjs(o.renewalDate) : null,
      incumbentInsurer: o.incumbentInsurer || undefined,
      targetPremium: o.targetPremium ?? undefined,
    });
  };

  const linkOk = !rfqLink || /^https?:\/\/\S+$/i.test(rfqLink.trim());
  const missing = [
    !picked && 'opportunity',
    !business && 'business type',
    business === 'RENEWAL' && !renewalDate && 'renewal date',
    !file && !(rfqLink && rfqLink.trim()) && 'RFQ Excel or link',
  ].filter(Boolean) as string[];

  const submit = async (v: Values) => {
    if (!picked || !v.businessType) return;
    setBusy(true);
    try {
      const c = await placementService.createTicket(
        {
          lineId: picked.lineId,
          businessType: v.businessType,
          renewalDate: v.businessType === 'RENEWAL' && v.renewalDate ? v.renewalDate.format('YYYY-MM-DD') : null,
          incumbentInsurer: v.businessType === 'NEW' ? null : v.incumbentInsurer || null,
          urgency: v.urgency,
          targetPremium: v.targetPremium ?? null,
          rfqLink: v.rfqLink?.trim() || null,
          note: v.note?.trim() || null,
          assigneeId: v.assigneeId ?? null,
        },
        file,
      );
      toast.success(`Ticket ${c.code} created`);
      reset();
      onCreated(c.id);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Create Ticket"
      width={640}
      onCancel={() => {
        reset();
        onClose();
      }}
      footer={null}
      destroyOnHidden
    >
      <Alert
        type="info"
        showIcon
        className="mb-4"
        message="For an RFQ that came outside BimaSetu. Nothing is read from the RFQ: the Excel and the link go to insurers as they are."
      />
      <Form<Values> form={form} layout="vertical" initialValues={{ urgency: 'MEDIUM' }} onFinish={submit}>
        <Form.Item label="Client's opportunity" required extra="Open Non-DUA opportunities with no placement ticket yet">
          <Select
            showSearch
            filterOption={false}
            value={picked?.lineId}
            placeholder="Search by client name, client code or opportunity ID"
            notFoundContent={search.trim().length < 2 ? 'Type at least 2 letters' : searching ? 'Searching…' : 'No open opportunity found'}
            onSearch={setSearch}
            onChange={pick}
            loading={searching}
            options={options.map((o) => ({
              value: o.lineId,
              label: `${toTitleCase(o.accountName)} · ${o.productName} · ${o.lineCode}`,
            }))}
          />
        </Form.Item>
        {picked && (
          <div className="-mt-2 mb-4 rounded bg-neutral-50 px-3 py-2 text-sm">
            <span className="text-neutral-500">Product</span> {picked.productName}
            <span className="ml-4 text-neutral-500">RM</span> {picked.rmName}
            {picked.accountCode && (
              <>
                <span className="ml-4 text-neutral-500">Client code</span> {picked.accountCode}
              </>
            )}
          </div>
        )}

        <div className="grid gap-x-4 md:grid-cols-2">
          <Form.Item name="businessType" label="Business type" rules={[{ required: true, message: 'Choose the business type' }]}>
            <Radio.Group optionType="button" options={BUSINESS.map((b) => ({ value: b.value, label: b.label }))} />
          </Form.Item>
          <Form.Item name="urgency" label="Urgency">
            <Radio.Group
              optionType="button"
              options={[
                { value: 'HIGH', label: 'High' },
                { value: 'MEDIUM', label: 'Medium' },
                { value: 'LOW', label: 'Low' },
              ]}
            />
          </Form.Item>
          {business === 'RENEWAL' && (
            <Form.Item name="renewalDate" label="Renewal date" rules={[{ required: true, message: 'Enter the renewal date' }]}>
              <DatePicker className="w-full" format="DD MMM YYYY" />
            </Form.Item>
          )}
          {(business === 'RENEWAL' || business === 'ROLLOVER') && (
            <Form.Item name="incumbentInsurer" label="Current insurer (optional)">
              <AutoComplete
                allowClear
                maxLength={120}
                placeholder="Who insures it today"
                options={insurers.map((n) => ({ value: n }))}
                filterOption={(input, o) => String(o?.value || '').toLowerCase().includes(input.toLowerCase())}
              />
            </Form.Item>
          )}
          <Form.Item name="targetPremium" label="Target premium (optional)">
            <InputNumber className="w-full" min={1} precision={0} prefix="₹" placeholder="Whole rupees" />
          </Form.Item>
          {people.length > 0 && (
            <Form.Item name="assigneeId" label="Owner" extra="Left empty, it goes to the product's placement executive">
              <Select
                allowClear
                placeholder="The product's executive"
                options={people.map((p) => ({ value: p.id, label: p.head ? `${p.name} (Head)` : p.name }))}
              />
            </Form.Item>
          )}
        </div>

        <div className="grid gap-x-4 md:grid-cols-2">
          <Form.Item label="RFQ Excel" extra=".xlsx, .xls or .csv, 10 MB">
            <Upload
              accept=".xlsx,.xls,.csv"
              maxCount={1}
              beforeUpload={(f) => {
                setFile(f);
                return false;
              }}
              onRemove={() => setFile(null)}
              fileList={file ? [{ uid: '1', name: file.name, status: 'done' }] : []}
            >
              <Button size="sm" variant="secondary-neutral">
                Choose the RFQ sheet
              </Button>
            </Upload>
          </Form.Item>
          <Form.Item
            name="rfqLink"
            label="RFQ link"
            extra="A shared sheet or folder, e.g. Google Drive"
            validateStatus={linkOk ? undefined : 'error'}
            help={linkOk ? undefined : 'Start the link with http:// or https://'}
          >
            <Input placeholder="https://…" maxLength={1000} />
          </Form.Item>
        </div>
        <Form.Item name="note" label="Note (optional)">
          <FieldTextarea minRows={2} maxLength={2000} placeholder="Anything the desk should know, e.g. how the RFQ came in" />
        </Form.Item>

        <div className="flex items-center justify-between gap-3">
          <div className="text-xs text-neutral-500">{missing.length ? `Missing: ${missing.join(', ')}` : 'Ready to create'}</div>
          <Button type="submit" loading={busy} disabled={missing.length > 0 || !linkOk}>
            Create ticket
          </Button>
        </div>
      </Form>
    </Modal>
  );
}
