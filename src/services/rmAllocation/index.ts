import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';

const base = () => `${getApiBaseUrl()}/rm-allocation`;

export type Designation = 'RM' | 'SRM' | 'AVP' | 'VP';
export type Param = 'GWP' | 'REV' | 'INS' | 'EB';
export type FallbackKind = 'SALES' | 'POST_SALES' | 'ABM';

export interface RmOwner {
  userId: number;
  name: string;
  designation: Designation;
  regions: string[];
  active: boolean;
  accountsHeld: number;
}

/** The RM allocation master (v75.21): bands · owners · regions, and the fallback users. */
export interface RmAllocationConfig {
  levels: Designation[];
  regions: string[];
  params: { id: Param; label: string }[];
  bands: {
    param: Param;
    label: string;
    from: Record<'SRM' | 'AVP' | 'VP', number>;
  }[];
  owners: RmOwner[];
  coverage: {
    region: string;
    cells: {
      level: Designation;
      owners: { userId: number; name: string; next: boolean }[];
    }[];
  }[];
  emptyCells: number;
  states: { state: string; region: string }[];
  fallbacks: {
    kind: FallbackKind;
    userId: number | null;
    name: string | null;
  }[];
  candidates: {
    userId: number;
    name: string;
    role: string;
    designation: Designation | null;
    inRoster: boolean;
  }[];
}

export interface RmTestResult {
  kind: 'ok' | 'need' | 'noregion' | 'miss' | 'existing';
  message?: string;
  region?: string;
  level: Designation | null;
  rows?: {
    param: Param;
    label: string;
    value: number | null;
    has: boolean;
    level: Designation | null;
  }[];
  owner: { userId: number; name: string } | null;
  turn: { index: number; of: number } | null;
  fallback: { userId: number; name: string } | null;
  assigned: boolean;
}

const config = () => getRestClient<RmAllocationConfig>(base());
const saveBand = (param: Param, level: 'SRM' | 'AVP' | 'VP', amount: number) =>
  getRestClient<RmAllocationConfig>(`${base()}/bands`, {
    method: 'PUT',
    body: { param, level, amount },
  });
const saveOwner = (body: {
  userId?: number;
  name?: string;
  email?: string;
  designation: Designation;
  regions: string[];
}) =>
  getRestClient<RmAllocationConfig>(`${base()}/owners`, {
    method: 'POST',
    body,
  });
const removeOwner = (userId: number) =>
  getRestClient<RmAllocationConfig>(`${base()}/owners/${userId}`, {
    method: 'DELETE',
  });
const saveState = (state: string, region: string) =>
  getRestClient<RmAllocationConfig>(`${base()}/states`, {
    method: 'PUT',
    body: { state, region },
  });
const test = (body: {
  state: string;
  gwp?: number | null;
  rev?: number | null;
  ins?: number | null;
  eb?: number | null;
  hasRm?: boolean;
  assign?: boolean;
}) => getRestClient<RmTestResult>(`${base()}/test`, { method: 'POST', body });
const saveFallbacks = (body: Partial<Record<FallbackKind, number | null>>) =>
  getRestClient<RmAllocationConfig>(`${base()}/fallbacks`, {
    method: 'PUT',
    body,
  });

export default {
  config,
  saveBand,
  saveOwner,
  removeOwner,
  saveState,
  test,
  saveFallbacks,
};
