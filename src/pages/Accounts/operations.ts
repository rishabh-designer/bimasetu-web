import { App } from 'antd';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import accountService, {
  AccountFilter,
  KycPayload,
  ProfilePayload,
} from '../../services/accounts';
import { Contact } from '../../services/types';
import { errorMessage } from '../../utils/format';
import { toast } from '../../components/Toast';

/** One page of the accounts list, fetched from the server (the list is too long to load whole). */
export function useAccountList(
  filter: AccountFilter,
  page: number,
  pageSize: number,
) {
  const { scope } = useAuth();
  const key = JSON.stringify(filter);
  return useApi(
    () => accountService.listPage(scope, filter, page, pageSize),
    [scope, key, page, pageSize],
  );
}

export function useAccount360(id: number) {
  const api = useApi(() => accountService.get(id), [id]);
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [kycError, setKycError] = useState<string | null>(null);

  const verifyKyc = async (payload: KycPayload) => {
    setSaving(true);
    setKycError(null);
    try {
      const res = await accountService.verifyKyc(id, payload);
      if (res.merged) {
        toast.success(
          'This account matched an existing one and was merged into it',
        );
        navigate(`/accounts/${res.accountId}`);
      } else {
        toast.success('KYC verified');
        await api.reload();
      }
      return true;
    } catch (e) {
      setKycError(errorMessage(e));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const saveContact = async (
    contact: Partial<Contact>,
    existingId?: number,
  ) => {
    setSaving(true);
    try {
      if (existingId) await accountService.updateContact(existingId, contact);
      else await accountService.addContact(id, contact);
      toast.success(existingId ? 'Contact updated' : 'Contact added');
      await api.reload();
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const deactivateContact = (contactId: number) =>
    saveContact({ active: false }, contactId);

  /** v75.32: only while the account is provisional — it decides the KYC documents. */
  const setCustomerType = async (customerType: string) => {
    try {
      await accountService.setCustomerType(id, customerType);
      toast.success(
        'Customer type changed - KYC asks for the matching documents',
      );
      await api.reload();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  /** QA: Profile edit (communication address, industry, GST address when OCR did not read it). */
  const updateProfile = async (body: ProfilePayload) => {
    setSaving(true);
    try {
      const res = await accountService.updateProfile(id, body);
      toast.success(res.updated ? 'Profile updated' : 'Nothing changed');
      await api.reload();
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      return false;
    } finally {
      setSaving(false);
    }
  };

  /** Merges another account with the same PAN into this one; it then shows here, with this account's name and owner. */
  const mergeIn = async (fromId: number, fromCode: string) => {
    setSaving(true);
    try {
      const res = await accountService.mergeIn(id, fromId, api.data?.account.version);
      toast.success(`${fromCode} merged into this account${res.kycTaken ? ', with its KYC' : ''}`);
      await api.reload();
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      return false;
    } finally {
      setSaving(false);
    }
  };

  return {
    ...api,
    saving,
    mergeIn,
    updateProfile,
    verifyKyc,
    kycError,
    setKycError,
    saveContact,
    deactivateContact,
    setCustomerType,
  };
}
