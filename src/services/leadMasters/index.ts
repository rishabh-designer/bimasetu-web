import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';
import {
  AssignResult,
  LeadMastersConfig,
  LeadOutcome,
  LeadPriorityRule,
  LeadValueGroup,
  PriorityResult,
} from '../types';

const base = () => `${getApiBaseUrl()}/lead-masters`;

export interface TeamPayload {
  name: string;
  active: boolean;
  managerId: number | null;
  productIds: number[];
  memberIds: number[];
}

export type PriorityRulePayload = Omit<LeadPriorityRule, 'id' | 'position'>;

/** Every save returns the whole config, as reloaded by the backend. */
const config = () => getRestClient<LeadMastersConfig>(base());
const saveTeam = (id: number | null, body: TeamPayload) =>
  getRestClient<LeadMastersConfig>(
    id ? `${base()}/teams/${id}` : `${base()}/teams`,
    { method: id ? 'PUT' : 'POST', body },
  );
const deleteTeam = (id: number) =>
  getRestClient<LeadMastersConfig>(`${base()}/teams/${id}`, {
    method: 'DELETE',
  });
const resetRotation = (id: number) =>
  getRestClient<LeadMastersConfig>(`${base()}/teams/${id}/reset-rotation`, {
    method: 'POST',
  });
const saveValueRules = (body: {
  groups: LeadValueGroup[];
  rules: Record<string, LeadOutcome>;
}) =>
  getRestClient<LeadMastersConfig>(`${base()}/value-rules`, {
    method: 'PUT',
    body,
  });
const saveStages = (
  stages: { step: string; priority: string; opensAt: string }[],
) =>
  getRestClient<LeadMastersConfig>(`${base()}/priority/stages`, {
    method: 'PUT',
    body: { stages },
  });
const savePriorityRule = (id: number | null, body: PriorityRulePayload) =>
  getRestClient<LeadMastersConfig>(
    id ? `${base()}/priority/rules/${id}` : `${base()}/priority/rules`,
    { method: id ? 'PUT' : 'POST', body },
  );
const deletePriorityRule = (id: number) =>
  getRestClient<LeadMastersConfig>(`${base()}/priority/rules/${id}`, {
    method: 'DELETE',
  });
const testAssign = (body: { productId: number; si?: string; rev?: string }) =>
  getRestClient<AssignResult>(`${base()}/test/assign`, {
    method: 'POST',
    body,
  });
const testPriority = (body: {
  stageId: number;
  productId?: number;
  si?: string;
  rev?: string;
}) =>
  getRestClient<PriorityResult>(`${base()}/test/priority`, {
    method: 'POST',
    body,
  });

export default {
  config,
  saveTeam,
  deleteTeam,
  resetRotation,
  saveValueRules,
  saveStages,
  savePriorityRule,
  deletePriorityRule,
  testAssign,
  testPriority,
};
