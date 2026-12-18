import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';
import { BkCompanyKyc, Account, Account360, AccountDocument, Contact, Scope, VaatunAccount } from '../types';

const base = () => `${getApiBaseUrl()}/accounts`;

export interface GstinLookup {
  gstin: string;
  pan: string;
  state: string | null;
  match: {
    id: number;
    code: string;
    legalName: string;
    ownerName: string;
  } | null;
}

export interface AadhaarLookup {
  aadhaarLast4: string;
  match: GstinLookup['match'];
}

/** Get verified, step 2: the values OCR read (corrected where it misread), with the two uploaded documents. */
export interface KycPayload {
  panDocumentId: number;
  secondDocumentId: number;
  pan: string;
  gstin?: string;
  aadhaar?: string;
  legalName: string;
  /** QA: the GST registered address, typed only when OCR could not read it from the certificate */
  gstAddress?: string;
  /** Vaatun needs the client's pincode (city and state come from it) and, for a company, its industry (Vaatun's list) */
  pincode: string;
  industry?: string;
}

export interface OcrRead {
  pan: string | null;
  gstin: string | null;
  aadhaar?: string | null;
  aadhaarLast4: string | null;
  legalName: string | null;
  /** QA: the GST certificate's principal place of business, as OCR read it */
  gstAddress?: string | null;
  engine: string;
  found: string[];
  simulated: string[];
}

export type KycDocType = 'PAN' | 'GST_CERT' | 'AADHAAR';

const lookup = (gstin: string) =>
  getRestClient<GstinLookup>(`${base()}/lookup`, { params: { gstin } });
const lookupAadhaar = (aadhaar: string) =>
  getRestClient<AadhaarLookup>(`${base()}/lookup`, { params: { aadhaar } });
const setCustomerType = (id: number, customerType: string) =>
  getRestClient<{ customerType: string }>(`${base()}/${id}/customer-type`, {
    method: 'PATCH',
    body: { customerType },
  });
/** Get verified, step 1: upload one document; it is stored and read by OCR. */
const uploadKycDocument = (id: number, docType: KycDocType, file: File) => {
  const body = new FormData();
  body.append('docType', docType);
  body.append('file', file);
  return getRestClient<{ document: AccountDocument; read: OcrRead }>(
    `${base()}/${id}/kyc/documents`,
    { method: 'POST', body },
  );
};
const documentUrl = (accountId: number, documentId: number) =>
  `${base()}/${accountId}/documents/${documentId}/file`;
/** The Accounts list filters (QA 27). */
export interface AccountFilter {
  q?: string;
  live?: 'OPEN' | 'RENEWAL' | 'NONE';
  identity?: 'VERIFIED' | 'PROVISIONAL';
  industry?: string;
  state?: string;
  ownerId?: number;
  sort?: 'updated' | 'name' | 'created';
}
const list = (scope?: Scope, filter?: AccountFilter) =>
  getRestClient<Account[]>(base(), { params: { scope, ...(filter || {}) } });
/** One page of the accounts list: the page's rows, how many match in all, and the More filters' choices. */
export interface AccountPage {
  items: Account[];
  total: number;
  page: number;
  pageSize: number;
  options: { industries: string[]; states: string[] };
}
const listPage = (scope: Scope | undefined, filter: AccountFilter, page: number, pageSize: number) =>
  getRestClient<AccountPage>(base(), { params: { scope, ...filter, page, pageSize } });
const get = (id: number) => getRestClient<Account360>(`${base()}/${id}`);
const addContact = (id: number, body: Partial<Contact>) =>
  getRestClient<Contact>(`${base()}/${id}/contacts`, { method: 'POST', body });
const updateContact = (contactId: number, body: Partial<Contact>) =>
  getRestClient<Contact>(`${base()}/contacts/${contactId}`, {
    method: 'PATCH',
    body,
  });
/** QA: Profile edit (account owner): communication address, industry, and the GST address when OCR did not read it. */
export interface ProfilePayload {
  commAddress?: string;
  /** one of Vaatun's company industries */
  industry?: string;
  pincode?: string;
  gstAddress?: string;
  version?: number;
}
const updateProfile = (id: number, body: ProfilePayload) =>
  getRestClient<{ updated: boolean; changed: string[] }>(`${base()}/${id}/profile`, {
    method: 'PATCH',
    body,
  });

const verifyKyc = (id: number, body: KycPayload) =>
  getRestClient<{ merged: boolean; accountId: number }>(
    `${base()}/${id}/kyc/verify`,
    { method: 'POST', body },
  );

/** Merges another account with the same PAN into this one (the Administrator or a manager). */
const mergeIn = (id: number, fromId: number, version?: number) =>
  getRestClient<{ merged: boolean; accountId: number; kycTaken: boolean }>(`${base()}/${id}/merge`, {
    method: 'POST',
    body: { fromId, version },
  });

/** The KYC BK holds for the account's BK company (read from BK, not kept in BimaSetu). */
/** The account's policies as BK has them (newest first), with the opportunity each belongs to. */
const policies = (id: number) => getRestClient<{ policies: any[]; linked: boolean }>(`${base()}/${id}/policies`);
/** Short-lived links to one of the account's policies' copy and RHL. */
const policyLinks = (id: number, policyId: number) =>
  getRestClient<{ copyLink: string | null; rhlLink: string | null }>(`${base()}/${id}/policies/${policyId}/links`);
/** The account's record in Vaatun (accounts brought over from it): policies, contacts and files, read live. */
const vaatun = (id: number) => getRestClient<VaatunAccount>(`${base()}/${id}/vaatun`);
/** A fresh short-lived link to one Vaatun policy's document (null when Vaatun has none). */
const vaatunPolicyDocument = (id: number, policyId: number) =>
  getRestClient<{ url: string | null }>(`${base()}/${id}/vaatun/policies/${policyId}/document`);
/** A fresh short-lived link to one of the account's Vaatun files. */
const vaatunFile = (id: number, fileId: string) =>
  getRestClient<{ url: string | null }>(`${base()}/${id}/vaatun/files/${encodeURIComponent(fileId)}`);
const bkKyc = (id: number, links = false) =>
  getRestClient<{ kyc: BkCompanyKyc | null; source: string | null }>(
    `${base()}/${id}/bk-kyc`,
    links ? { params: { links: '1' } } : undefined,
  );

export default {
  listPage,
  vaatun,
  vaatunPolicyDocument,
  vaatunFile,
  bkKyc,
  policies,
  policyLinks,
  lookup,
  lookupAadhaar,
  list,
  get,
  addContact,
  updateContact,
  verifyKyc,
  mergeIn,
  updateProfile,
  setCustomerType,
  uploadKycDocument,
  documentUrl,
};
