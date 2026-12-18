import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';

const base = () => `${getApiBaseUrl()}/abm-assignment`;

export interface AbmPoolMember {
  userId: number;
  name: string;
  inPool: boolean;
  /** Active but has not accepted the invite: skipped by the rotation. */
  invited?: boolean;
  active: boolean;
  customers: number;
  byRoundRobin: number;
  lastAssignedAt: string | null;
}

export interface AbmAssignmentConfig {
  pool: AbmPoolMember[];
  nextUserId: number | null;
  nextInTurn: string[];
}

/** The ABM assignment master (v75): who becomes a customer's ABM at Payment Completed. */
const config = () => getRestClient<AbmAssignmentConfig>(base());
const savePool = (pool: { userId: number; inPool: boolean }[]) =>
  getRestClient<AbmAssignmentConfig>(`${base()}/pool`, {
    method: 'PUT',
    body: { pool },
  });
const reset = () =>
  getRestClient<AbmAssignmentConfig>(`${base()}/reset`, { method: 'POST' });
const reassignCustomer = (accountId: number, userId: number) =>
  getRestClient<{ abmId: number; abmName: string; tasksMoved: number }>(
    `${getApiBaseUrl()}/accounts/${accountId}/abm`,
    {
      method: 'POST',
      body: { userId },
    },
  );

export default { config, savePool, reset, reassignCustomer };
