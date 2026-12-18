import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';
import { LineStatus, WaitingOn } from '../types';

export type BucketKey = 'OVERDUE' | 'TODAY' | 'D7' | 'D30' | 'D60' | 'D90';
export type RenewalState = 'OPEN' | 'RENEWED' | 'NOT_RENEWED';

/** One renewal opportunity, as the Renewals page, the RM home and the account's Renewals tab list it. */
export interface RenewalRow {
  id: number;
  code: string;
  opportunityId: number;
  opportunityCode: string;
  name: string;
  product: string;
  productCategory: string | null;
  renewable: boolean;
  accountId: number;
  accountName: string;
  ownerId: number;
  ownerName: string;
  policy: {
    number: string | null;
    internalNumber: string | null;
    insurer: string | null;
    bkPolicyId: number | null;
  };
  due: string | null;
  daysToExpiry: number | null;
  lapsed: boolean;
  bucket: BucketKey | null;
  priority: 'P1' | 'P2' | 'P3' | null;
  urgent: boolean;
  notStarted: boolean;
  rfqCase: 'CARRIED' | 'PREFILLED' | null;
  rfqLabel: string;
  stage: number;
  stageName: string;
  status: LineStatus;
  statusName: string;
  waitingOn: WaitingOn | 'NONE';
  premium: number | null;
  state: RenewalState;
  paidAt: string | null;
  /** View list only */
  mark?: 'Renewed' | 'Open' | 'Lost';
}

export interface Bucket {
  key: BucketKey;
  label: string;
  subtitle: string;
  tone: 'red' | 'amber' | 'blue' | 'grey';
  count: number;
  premium: number;
  rows: RenewalRow[];
}

export interface RenewalList {
  buckets: Bucket[];
  due: number;
  renewed: RenewalRow[];
  notRenewed: RenewalRow[];
  urgentDays: number;
  leadDays: number;
}

export interface MonthScore {
  month: string;
  due: number;
  paid: number;
  pct: number | null;
}

export interface RenewalHome {
  month: string;
  months: { value: string; label: string }[];
  score: MonthScore;
  crossSell: { count: number; previous: number; previousMonth: string };
  due30: { count: number; premium: number; thisWeek: number };
  urgent: {
    rows: RenewalRow[];
    lapsed: number;
    expiring: number;
    atRisk: number;
  };
  upcoming: { key: BucketKey; label: string; rows: RenewalRow[] }[];
  urgentDays: number;
}

export interface MonthList {
  month: string;
  renewals: RenewalRow[];
  crossSells: {
    id: number;
    code: string;
    accountId: number;
    accountName: string;
    product: string;
    paidAt: string;
    amount: number | null;
    soldBy: string | null;
  }[];
}

export interface RenewalReward {
  id: number;
  code: string;
  accountName: string;
  product: string;
  premium: number | null;
  month: string;
  before: { paid: number; due: number; pct: number | null };
  after: { paid: number; due: number; pct: number | null };
}

export interface RenewalMasterProduct {
  id: number;
  name: string;
  category: string;
  renewable: boolean;
  policiesInForce: number;
  expiring90: number;
  openRenewals: number | null;
}

export interface RenewalMaster {
  canEdit: boolean;
  counts: { products: number; renewable: number; notRenewable: number };
  products: RenewalMasterProduct[];
  changed?: { productId: number; renewable: boolean; opened: number };
}

/** The renewal block on a renewal opportunity (LineDetail.renewal). */
export interface RenewalBlock {
  name: string;
  due: string | null;
  daysToExpiry: number | null;
  lapsed: boolean;
  urgent: boolean;
  notStarted: boolean;
  priority: 'P1' | 'P2' | 'P3' | null;
  state: RenewalState;
  nonRenewable: string | null;
  policy: {
    number: string | null;
    internalNumber: string | null;
    insurer: string | null;
    bkPolicyId: number | null;
    premium: number | null;
  };
  boughtAs: 'DUA' | 'NON_DUA' | null;
  freshLineId: number | null;
  freshCode: string | null;
  requirementFetched: number;
  rfqCase: 'CARRIED' | 'PREFILLED' | null;
  rfqFields: { filled: number; total: number; code: string; id: number } | null;
  kyc: { verified: boolean; verifiedAt: string | null } | null;
  contact: { name: string | null; email: string | null } | null;
}

const base = () => `${getApiBaseUrl()}/renewals`;

const list = (accountId?: number) =>
  getRestClient<RenewalList>(base(), { params: { accountId } });
const home = (month?: string) =>
  getRestClient<RenewalHome>(`${base()}/home`, { params: { month } });
const monthList = (month: string) =>
  getRestClient<MonthList>(`${base()}/month`, { params: { month } });
const score = () =>
  getRestClient<(MonthScore & { urgent: number }) | null>(`${base()}/score`);
const rewards = () => getRestClient<RenewalReward[]>(`${base()}/rewards`);
const rewardSeen = (lineId: number) =>
  getRestClient(`${base()}/rewards/${lineId}/seen`, { method: 'POST' });
const master = () => getRestClient<RenewalMaster>(`${base()}/master`);
const setRenewable = (productId: number, renewable: boolean) =>
  getRestClient<RenewalMaster>(`${base()}/master/${productId}`, {
    method: 'PUT',
    body: { renewable },
  });

const renewalService = {
  list,
  home,
  monthList,
  score,
  rewards,
  rewardSeen,
  master,
  setRenewable,
};
export default renewalService;

/** "3 days left" · "Expires today" · "2 days ago" */
export const countdown = (days: number | null) =>
  days === null
    ? '-'
    : days === 0
      ? 'Expires today'
      : days > 0
        ? `${days} day${days === 1 ? '' : 's'} left`
        : `${-days} day${days === -1 ? '' : 's'} ago`;

/** ₹ in lakh for the tiles: 830000 → "₹8.3 L" */
export const lakh = (n: number) =>
  n >= 100000
    ? `₹${(Math.round(n / 10000) / 10).toLocaleString('en-IN')} L`
    : `₹${Math.round(n).toLocaleString('en-IN')}`;
