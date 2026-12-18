import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';

const base = () => `${getApiBaseUrl()}/users`;

export type FunctionCode =
  | 'PRE_SALES'
  | 'SALES'
  | 'POST_SALES'
  | 'CUSTOMER_SUCCESS'
  | 'PAYMENT_DESK'
  | 'POST_PAYMENT_DESK'
  | 'ALL_PAYMENT_DESKS';

export interface UserRow {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  functionCode: FunctionCode;
  functionLabel: string;
  level: 'EXEC' | 'MANAGER';
  productCategory: string | null;
  title: string | null;
  reportsToId: number | null;
  reportsToName: string | null;
  /** Everyone below them, at any depth. */
  teamSize: number;
  status: 'ACTIVE' | 'INVITED' | 'INACTIVE';
  invitedAt: string | null;
  joinedAt: string | null;
  deactivatedAt: string | null;
  openOpportunities: number;
  signIns: number;
  lastSignInAt: string | null;
  /** their partner id in Vaatun (Booked By / Under / Business Credit on the Draft policies BimaSetu creates) */
  vaatunPartnerId?: number | null;
}

export interface UsersMaster {
  functions: { code: FunctionCode; label: string }[];
  users: UserRow[];
}

export interface UserPayload {
  name: string;
  email: string;
  phone?: string;
  functionCode?: FunctionCode;
  level: 'EXEC' | 'MANAGER';
  productCategory?: string | null;
  reportsToId?: number | null;
  active?: boolean;
}

/** A one-time link the person sets their own password with — shown once. */
export interface CredentialLink {
  path: string;
  expiresAt: string;
  purpose?: 'INVITE' | 'RESET';
}

const list = () => getRestClient<UsersMaster>(base());
const create = (body: UserPayload) =>
  getRestClient<{ userId: number; invite: CredentialLink; list: UsersMaster }>(
    base(),
    { method: 'POST', body },
  );
const update = (id: number, body: UserPayload) =>
  getRestClient<{ movedReportees: string[]; list: UsersMaster }>(
    `${base()}/${id}`,
    { method: 'PUT', body },
  );
const setVaatunPartner = (id: number, vaatunPartnerId: number | null) =>
  getRestClient<{ id: number; vaatunPartnerId: number | null }>(`${base()}/${id}/vaatun-partner`, {
    method: 'PUT',
    body: { vaatunPartnerId },
  });
const reissueLink = (id: number) =>
  getRestClient<CredentialLink>(`${base()}/${id}/link`, { method: 'POST' });

const describeLink = (token: string) =>
  getRestClient<{
    name: string;
    email: string;
    purpose: 'INVITE' | 'RESET';
    expiresAt: string;
  }>(`${getApiBaseUrl()}/auth/links/${token}`);
const setPassword = (token: string, password: string) =>
  getRestClient<{ email: string }>(`${getApiBaseUrl()}/auth/links/${token}`, {
    method: 'POST',
    body: { password },
  });

export default { list, create, update, setVaatunPartner, reissueLink, describeLink, setPassword };
