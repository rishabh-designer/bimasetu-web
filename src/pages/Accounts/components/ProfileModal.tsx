import { Alert, Form, Input, Modal } from 'antd';
import { useEffect } from 'react';
import VaatunIndustrySelect from '../../../components/VaatunIndustrySelect';
import { ProfilePayload } from '../../../services/accounts';
import { Account } from '../../../services/types';
import { FieldTextarea } from '../../../components/FieldInput';

/**
 * QA: edit the account's Profile (the account owner). Communication address, pincode and industry (Vaatun's list) are
 * editable. The GST registered address is editable only when OCR could not read it from the GST certificate; PAN, GSTIN
 * and Aadhaar come from Get verified and are not changed here.
 */
export default function ProfileModal({
  account,
  open,
  saving,
  onClose,
  onSave,
}: {
  account: Account;
  open: boolean;
  saving: boolean;
  onClose: () => void;
  onSave: (body: ProfilePayload) => Promise<boolean>;
}) {
  const [form] = Form.useForm();
  const noGst = account.customerType === 'SOLE_NOGST';
  const gstLocked = account.gstAddressSource === 'OCR';
  useEffect(() => {
    if (open) {
      form.resetFields();
      form.setFieldsValue({
        commAddress: account.commAddress || '',
        industry: account.industry || undefined,
        pincode: account.pincode || '',
        gstAddress: account.gstAddress || '',
      });
    }
  }, [open, form, account]);

  const submit = async () => {
    const v = await form.validateFields();
    const body: ProfilePayload = {
      commAddress: v.commAddress,
      pincode: String(v.pincode || '').trim(),
      version: account.version,
    };
    if (!noGst) body.industry = v.industry || '';
    if (!noGst && !gstLocked) body.gstAddress = v.gstAddress;
    if (await onSave(body)) onClose();
  };

  return (
    <Modal
      open={open}
      title="Edit Profile"
      onCancel={onClose}
      onOk={submit}
      okText="Save"
      confirmLoading={saving}
      maskClosable={false}
      destroyOnHidden
    >
      <Form form={form} layout="vertical">
        <Form.Item name="commAddress" label="Communication address">
          <FieldTextarea minRows={2} maxLength={500} />
        </Form.Item>
        <Form.Item
          name="pincode"
          label="Pincode"
          rules={[{ pattern: /^[1-9]\d{5}$/, message: 'The pincode is 6 digits' }]}
        >
          <Input maxLength={6} inputMode="numeric" className="w-40" />
        </Form.Item>
        {!noGst && (
          <Form.Item name="industry" label="Industry">
            <VaatunIndustrySelect />
          </Form.Item>
        )}
        {!noGst && (
          <Form.Item
            name="gstAddress"
            label="GST registered address"
            extra={
              gstLocked
                ? 'Read by OCR from the GST certificate, so it cannot be edited.'
                : account.gstAddressSource === 'MANUAL'
                  ? 'Typed because OCR could not read it from the GST certificate.'
                  : 'Not read yet: Get verified reads it from the GST certificate. You can type it as the certificate shows it.'
            }
          >
            <FieldTextarea minRows={2} maxLength={500} disabled={gstLocked} />
          </Form.Item>
        )}
      </Form>
      <Alert
        type="info"
        showIcon
        message="PAN, GSTIN and Aadhaar come from Get verified (OCR) and are not edited here."
      />
    </Modal>
  );
}
