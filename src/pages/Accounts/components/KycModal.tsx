import { CheckCircleFilled, UploadOutlined } from '@ant-design/icons';
import { Alert, App, Form, Input, Modal, Upload } from 'antd';
import { useEffect, useState } from 'react';
import Button from '../../../components/Button';
import VaatunIndustrySelect from '../../../components/VaatunIndustrySelect';
import accountService, {
  KycDocType,
  KycPayload,
  OcrRead,
} from '../../../services/accounts';
import { Account, AccountDocument } from '../../../services/types';
import { errorMessage } from '../../../utils/format';
import { toast } from '../../../components/Toast';
import { FieldTextarea } from '../../../components/FieldInput';

type Slot = { doc: AccountDocument; read: OcrRead } | null;

/**
 * Get verified (PRD §2.5 · feedback #14). The user uploads the KYC documents the customer type asks for —
 * the PAN card and the GST certificate, or the PAN card and Aadhaar for a sole proprietor without GST.
 * OCR reads the numbers and the legal name; the user checks them (and corrects a misread) before anything
 * is written. The PAN must match the PAN inside the GSTIN. The legal name on the PAN replaces the account
 * name; the change is shown first. A GSTIN or Aadhaar that belongs to another account merges into it.
 */
export default function KycModal({
  account,
  open,
  onClose,
  onSubmit,
  saving,
  error,
}: {
  account: Account;
  open: boolean;
  onClose: () => void;
  onSubmit: (p: KycPayload) => Promise<boolean>;
  saving: boolean;
  error: string | null;
}) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const byAadhaar = account.customerType === 'SOLE_NOGST';
  const secondType: KycDocType = byAadhaar ? 'AADHAAR' : 'GST_CERT';
  const secondLabel = byAadhaar ? 'Aadhaar' : 'GST certificate';
  const [pan, setPan] = useState<Slot>(null);
  const [second, setSecond] = useState<Slot>(null);
  const [uploading, setUploading] = useState<KycDocType | null>(null);
  const [read, setRead] = useState(false);

  const panV = (Form.useWatch('pan', form) || '').toUpperCase();
  const gstinV = (Form.useWatch('gstin', form) || '').toUpperCase();
  const legalName = Form.useWatch('legalName', form) || '';
  const panOk = /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panV);
  const gstinOk = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstinV);
  const numbersRead = panOk && (byAadhaar || gstinOk);
  const panMismatch =
    !byAadhaar &&
    panV.length === 10 &&
    gstinV.length === 15 &&
    gstinV.slice(2, 12) !== panV;
  const renaming = legalName.trim() && legalName.trim() !== account.legalName;

  useEffect(() => {
    if (open) {
      setPan(null);
      setSecond(null);
      setRead(false);
      form.resetFields();
    }
  }, [open, form]);

  const upload = async (type: KycDocType, file: File) => {
    setUploading(type);
    try {
      const res = await accountService.uploadKycDocument(
        account.id,
        type,
        file,
      );
      (type === 'PAN' ? setPan : setSecond)({
        doc: res.document,
        read: res.read,
      });
      setRead(false);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUploading(null);
    }
    return false;
  };

  /** Puts what OCR read into the form for the user to check. */
  const readDocuments = () => {
    form.setFieldsValue({
      pan: pan?.read.pan || second?.read.pan || '',
      gstin: second?.read.gstin || '',
      aadhaar:
        second?.read.aadhaar ||
        (second?.read.aadhaarLast4
          ? `XXXX XXXX ${second.read.aadhaarLast4}`
          : ''),
      // QA: sole proprietor without GST → the name on the PAN; with GST (or not a sole proprietor) → the legal name on
      // the GST certificate
      legalName:
        (byAadhaar
          ? pan?.read.legalName
          : second?.read.legalName || pan?.read.legalName) ||
        account.legalName ||
        '',
      gstAddress: byAadhaar ? undefined : second?.read.gstAddress || '',
      pincode: account.pincode || '',
      industry: account.industry || undefined,
    });
    setRead(true);
  };

  const finish = async (v: any) => {
    const aadhaar = String(v.aadhaar || '').replace(/[\s-]/g, '');
    const ok = await onSubmit({
      panDocumentId: pan!.doc.id,
      secondDocumentId: second!.doc.id,
      pan: v.pan.trim().toUpperCase(),
      gstin: byAadhaar ? undefined : v.gstin.trim().toUpperCase(),
      // a masked number from OCR keeps the last four already on file; a typed twelve digits is checked and hashed
      aadhaar: byAadhaar && /^\d{12}$/.test(aadhaar) ? aadhaar : undefined,
      legalName: v.legalName.trim(),
      gstAddress:
        byAadhaar || gstAddressRead ? undefined : String(v.gstAddress || '').trim() || undefined,
      pincode: String(v.pincode || '').trim(),
      industry: byAadhaar ? undefined : v.industry || undefined,
    });
    if (ok) onClose();
  };

  const simulated = [pan, second].some((s) => s && s.read.simulated?.length);
  const gstAddressRead = !byAadhaar && !!second?.read.gstAddress;
  const slot = (type: KycDocType, label: string, hint: string, value: Slot) => (
    <div className="mb-3">
      <div className="mb-1.5 text-sm font-semibold text-neutral-700">{label}</div>
      {value ? (
        <div
          className="flex items-center justify-between gap-2 rounded-3xl border border-dashed px-4 py-3 text-sm"
          style={{ borderColor: '#4100CF', background: 'linear-gradient(to bottom, #fff, rgba(65,0,207,0.04))' }}
        >
          <span>
            <CheckCircleFilled className="text-success-500" />{' '}
            {value.doc.fileName}
            <span className="ml-2 text-xs text-neutral-500">
              read:{' '}
              {value.read.found.length || value.read.simulated?.length
                ? [...value.read.found, ...(value.read.simulated || [])].join(', ')
                : 'nothing - type what the document shows'}
            </span>
          </span>
          <Upload
            accept=".pdf,.png,.jpg,.jpeg"
            showUploadList={false}
            beforeUpload={(f) => upload(type, f)}
          >
            <Button size="sm" variant="link-neutral" loading={uploading === type}>
              Replace
            </Button>
          </Upload>
        </div>
      ) : (
        <Upload
          accept=".pdf,.png,.jpg,.jpeg"
          showUploadList={false}
          beforeUpload={(f) => upload(type, f)}
          disabled={!!uploading}
        >
          <div
            className="flex cursor-pointer flex-col items-center gap-1.5 rounded-3xl border border-dashed py-6 text-center transition-shadow"
            style={{ borderColor: '#4100CF', background: 'linear-gradient(to bottom, #fff, rgba(65,0,207,0.04))' }}
          >
            <UploadOutlined style={{ color: '#4100CF', fontSize: 16 }} />
            <div className="text-sm font-semibold" style={{ color: '#4100CF' }}>
              {uploading === type ? 'Uploading and reading…' : `Upload the ${label.toLowerCase()}`}
            </div>
            <div className="text-xs text-neutral-500">
              {hint} · PDF, PNG or JPEG, up to 10 MB
            </div>
          </div>
        </Upload>
      )}
    </div>
  );

  return (
    <Modal
      maskClosable={false}
      width={640}
      title="Get the account verified"
      open={open}
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          {read ? (
            <Button
              loading={saving}
              disabled={panMismatch}
              onClick={() => form.submit()}
            >
              Verify{renaming ? ' and update the name' : ''}
            </Button>
          ) : (
            <Button disabled={!pan || !second} onClick={readDocuments}>
              Read the documents
            </Button>
          )}
        </div>
      }
    >
      <div className="mb-3 text-sm text-neutral-600">
        <b>{account.customerTypeLabel}</b> - verified with the PAN card and the{' '}
        {secondLabel.toLowerCase()}.
        {account.isProvisional &&
          ' To change which documents, edit the customer type on the account.'}
      </div>
      {slot('PAN', 'PAN card', 'An image or a PDF of the card', pan)}
      {slot(
        secondType,
        secondLabel,
        byAadhaar ? 'The proprietor’s Aadhaar' : 'Form GST REG-06',
        second,
      )}
      {!read && (
        <div className="text-xs text-neutral-500">
          Both documents are read by OCR - the numbers, the legal name
          {byAadhaar ? ' on the PAN' : ' and the address on the GST certificate'}.
          You check them before anything changes.
        </div>
      )}
      {read && (
        <Form
          form={form}
          layout="vertical"
          onFinish={finish}
          className="mt-4"
        >
          {simulated && (
            <Alert
              className="mb-3"
              type="warning"
              showIcon
              message="Simulated OCR"
              description="This server has no OCR engine for scanned images; the values the file did not yield are filled from the account. Check them against the documents."
            />
          )}
          {panMismatch ? (
            <Alert
              className="mb-3"
              type="error"
              showIcon
              message="This PAN card does not match the PAN inside the GSTIN. One of them is wrong."
              description={`The PAN inside the GSTIN is ${gstinV.slice(2, 12)}; the PAN card reads ${panV}. Correct a misread below, or ask the client for the right document.`}
            />
          ) : !numbersRead ? (
            // QA: say "validated" only when the numbers are there; otherwise ask for them
            <Alert
              className="mb-3"
              type="warning"
              showIcon
              message={`OCR could not read ${[!panOk && 'the PAN', !byAadhaar && !gstinOk && 'the GSTIN'].filter(Boolean).join(' or ')} from the file.`}
              description="Type them below as the documents show them. If the file is a photo or a scan, a clearer copy (or the e-PAN / GST portal PDF) reads better."
            />
          ) : (
            <Alert
              className="mb-3"
              type="success"
              showIcon
              message={
                byAadhaar
                  ? 'Read. No GST on a proprietorship, so Aadhaar stands in for the registration certificate.'
                  : 'Read and validated. The ten characters inside the GSTIN are the PAN on the card.'
              }
            />
          )}
          <div className="grid gap-x-3 md:grid-cols-2">
            <Form.Item
              label="PAN read from the card"
              name="pan"
              rules={[
                {
                  required: true,
                  pattern: /^[A-Za-z]{5}[0-9]{4}[A-Za-z]$/,
                  message: 'Five letters, four digits, one letter',
                },
              ]}
            >
              <Input style={{ textTransform: 'uppercase' }} maxLength={10} />
            </Form.Item>
            {byAadhaar ? (
              <Form.Item
                label="Aadhaar read from the document"
                name="aadhaar"
                rules={[{ required: true, message: 'The Aadhaar number' }]}
                extra="Only the last four digits are kept."
              >
                <Input maxLength={14} />
              </Form.Item>
            ) : (
              <Form.Item
                label="GSTIN read from the certificate"
                name="gstin"
                rules={[
                  { required: true, len: 15, message: 'Fifteen characters' },
                ]}
              >
                <Input style={{ textTransform: 'uppercase' }} maxLength={15} />
              </Form.Item>
            )}
          </div>
          {!byAadhaar && (
            <Form.Item
              label="GST registered address"
              name="gstAddress"
              extra={
                gstAddressRead
                  ? 'Read by OCR from the GST certificate (address of the principal place of business).'
                  : 'OCR could not read it from the certificate: type it as the certificate shows it. You can also add it later on Profile.'
              }
            >
              <FieldTextarea minRows={2} maxLength={500} disabled={gstAddressRead} />
            </Form.Item>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Form.Item
              label="Pincode"
              name="pincode"
              extra="Of the client's address. Vaatun takes the city and state from it."
              rules={[
                { required: true, message: "The client's pincode" },
                { pattern: /^[1-9]\d{5}$/, message: 'The pincode is 6 digits' },
              ]}
            >
              <Input maxLength={6} inputMode="numeric" />
            </Form.Item>
            {!byAadhaar && (
              <Form.Item
                label="Industry"
                name="industry"
                extra="From Vaatun's list."
                rules={[{ required: true, message: "Pick the client's industry" }]}
              >
                <VaatunIndustrySelect />
              </Form.Item>
            )}
          </div>
          <Form.Item
            label={byAadhaar ? 'Legal name as per PAN' : 'Legal name as per GST certificate'}
            name="legalName"
            extra={
              byAadhaar
                ? 'Read by OCR from the PAN card, else the name on the account. Check it against the PAN card: this is what the account will be called.'
                : 'Read by OCR from the GST certificate (legal name), else the PAN card, else the name on the account. Check it: this is what the account will be called.'
            }
            rules={[
              { required: true, message: 'The legal name' },
            ]}
          >
            <Input />
          </Form.Item>
          {renaming ? (
            <Alert
              type="warning"
              showIcon
              message="Legal name will change"
              description={`${account.legalName} → ${legalName.trim()}. Every screen, document, search and opportunity name follows the PAN from here. The name typed at creation stays on the activity trail and on Profile.`}
            />
          ) : (
            legalName.trim() && (
              <Alert
                type="info"
                showIcon
                message="The name on the account already matches the PAN card. Nothing to change."
              />
            )
          )}
        </Form>
      )}
      {error && (
        <Alert className="mt-3" type="error" showIcon message={error} />
      )}
    </Modal>
  );
}
