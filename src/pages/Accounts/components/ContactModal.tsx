import { Form, Input, Modal } from 'antd';
import { useEffect } from 'react';
import Button from '../../../components/Button';
import { Contact } from '../../../services/types';
import {
  emailRule,
  mobileInputProps,
  mobileRule,
  normalizeMobile,
} from '../../../utils/validation';

export default function ContactModal({
  open,
  contact,
  onClose,
  onSave,
  saving,
}: {
  open: boolean;
  contact: Contact | null;
  onClose: () => void;
  onSave: (c: Partial<Contact>, id?: number) => Promise<boolean>;
  saving: boolean;
}) {
  const [form] = Form.useForm();
  useEffect(() => {
    if (open)
      form.setFieldsValue(
        contact || { name: '', designation: '', mobile: '', email: '' },
      );
  }, [open, contact, form]);
  return (
    <Modal
      maskClosable={false}
      title={contact ? 'Edit contact' : 'Add a contact'}
      open={open}
      onCancel={onClose}
      destroyOnHidden
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary-neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={saving} onClick={() => form.submit()}>
            Save
          </Button>
        </div>
      }
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={async (v) => {
          if (await onSave(v, contact?.id)) onClose();
        }}
      >
        <Form.Item
          name="name"
          label="Name"
          rules={[{ required: true, message: 'Name is required' }]}
        >
          <Input />
        </Form.Item>
        <Form.Item name="designation" label="Designation - optional">
          <Input />
        </Form.Item>
        <Form.Item
          name="mobile"
          label="Mobile"
          normalize={normalizeMobile}
          rules={[mobileRule]}
        >
          <Input {...mobileInputProps} />
        </Form.Item>
        <Form.Item name="email" label="Email" rules={[emailRule]}>
          <Input />
        </Form.Item>
      </Form>
    </Modal>
  );
}
