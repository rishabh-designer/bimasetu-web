import { App } from 'antd';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import leadService from '../../services/leadMasters';
import { LeadMastersConfig } from '../../services/types';
import { errorMessage } from '../../utils/format';
import { toast } from '../../components/Toast';

/** ₹ amounts are entered and shown in crore (1 Cr = ₹1,00,00,000). */
export const CR = 1e7;
export const crore = (n?: number | null) =>
  n === null || n === undefined
    ? '-'
    : `₹${Math.round((n / CR) * 100) / 100} Cr`;
export const PRIO = ['P0', 'P1', 'P2', 'P3'];

/**
 * The lead masters: one config, every save returns it reloaded. Only the Administrator edits;
 * sales managers and heads read them and use "Test a lead".
 */
export function useLeadMasters() {
  const { user } = useAuth();
  const { message } = App.useApp();
  const api = useApi(() => leadService.config(), []);
  const [busy, setBusy] = useState(false);

  const save = async (work: () => Promise<LeadMastersConfig>, done: string) => {
    setBusy(true);
    try {
      api.setData(await work());
      toast.success(done);
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { ...api, busy, save, canEdit: user?.role === 'ADMIN' };
}
