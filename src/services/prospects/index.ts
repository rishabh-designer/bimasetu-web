import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';
import {
  AbmHome,
  HandedOffItem,
  ProspectDetail,
  ProspectListItem,
  ProspectMeta,
} from '../types';

const base = () => `${getApiBaseUrl()}/prospects`;

export interface PocPayload {
  name: string;
  mobile: string;
  designation?: string;
  email?: string;
}

export interface AddProspectPayload {
  company: string;
  poc1: PocPayload;
  poc2?: PocPayload;
  poc3?: PocPayload;
  poc4?: PocPayload;
  poc5?: PocPayload;
  dataSource?: string;
  industry?: string;
  productId?: number;
  renewalDate?: string;
  ownerId?: number;
}

export interface BulkRow {
  row: number;
  company: string;
  pocName: string;
  pocNumber: string;
  owner?: string;
  ownerName?: string;
  productName?: string | null;
  error?: string;
}

/** What a command returns: its result, the form to open next (calls), and the prospect as it is now. */
export interface CommandResult {
  result?: string;
  next?: 'OUTREACH' | 'CALL_OUTCOME' | 'BOOK' | null;
  outcomes?: string[];
  dnp?: number;
  opportunities?: {
    lineId: number;
    code: string;
    product: string;
    ownerName: string;
  }[];
  prospect: ProspectDetail;
}

const meta = () => getRestClient<ProspectMeta>(`${base()}/meta`);
const list = (params?: { q?: string; ownerId?: number }) =>
  getRestClient<{ items: ProspectListItem[]; counts: Record<string, number> }>(
    base(),
    { params },
  );
const get = (id: number) => getRestClient<ProspectDetail>(`${base()}/${id}`);
const add = (body: AddProspectPayload) =>
  getRestClient<ProspectDetail>(base(), { method: 'POST', body });
const bulk = (body: { csv: string; fileName?: string; commit?: boolean }) =>
  getRestClient<{ ok: BulkRow[]; bad: BulkRow[]; added: number }>(
    `${base()}/bulk`,
    { method: 'POST', body },
  );

export type ProspectCommand =
  | 'outreach'
  | 'call'
  | 'attempt'
  | 'book'
  | 'reschedule'
  | 'call-outcome'
  | 'tp-now'
  | 'tp-edit'
  | 'close'
  | 'reopen'
  | 'new-poc'
  | 'contacts'
  | 'reassign'
  | 'handoff';

const command = (
  id: number,
  name: ProspectCommand,
  body: Record<string, unknown>,
) =>
  getRestClient<CommandResult>(`${base()}/${id}/${name}`, {
    method: 'POST',
    body,
  });

const home = () => getRestClient<AbmHome>(`${getApiBaseUrl()}/abm/home`);
const handedOff = () =>
  getRestClient<HandedOffItem[]>(`${getApiBaseUrl()}/abm/handed-off`);

export default { meta, list, get, add, bulk, command, home, handedOff };
