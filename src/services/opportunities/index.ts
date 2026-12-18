import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';
import { AssignResult } from '../types';

const base = () => `${getApiBaseUrl()}/opportunities`;

/**
 * Prototype v75: an opportunity is one product for one company. It is worked as its
 * product line, so lists and the workspace use the lines service; this service only
 * creates opportunities and resolves an opportunity id to its line.
 */
export interface CreateOpportunityPayload {
  /** On an existing account (Account 360): the account and one of its contacts. */
  accountId?: number;
  contactId?: number;
  /** From scratch (v75.32): two questions first, then the GSTIN — or Aadhaar for a sole proprietor without GST. */
  isSoleProprietor?: boolean;
  hasGst?: boolean;
  aadhaar?: string;
  gstin?: string;
  legalName?: string;
  commAddress?: string;
  gstAddress?: string;
  contact?: {
    name: string;
    mobile: string;
    email: string;
    designation?: string;
  };
  productId: number;
  /**
   * Source Website: entered from the dashboard until the website is wired in, it is routed by Lead assignment
   * and opens at the stage its drop-off maps to. A drop-off after a quote was picked carries that quote.
   */
  webDropStep?: string;
  webQuote?: { insurerId: number; premium: string };
  leadSi?: string;
  leadTurnover?: string;
  businessType: 'FRESH' | 'MARKET_ROLLOVER';
  source: string;
}

const create = (body: CreateOpportunityPayload) =>
  getRestClient<{
    accountId: number;
    opportunityId: number;
    lineId: number;
    accountMatched: boolean;
    warnings: string[];
    assignment: AssignResult | null;
  }>(base(), {
    method: 'POST',
    body,
  });

const resolve = (id: number) =>
  getRestClient<{
    opportunityId: number;
    opportunityCode: string;
    lineId: number;
    lineCode: string;
  }>(`${base()}/${id}`);

export default { create, resolve };
