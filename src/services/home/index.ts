import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';
import { LineListItem, Task, User } from '../types';

export interface MyHome {
  newlyAssigned: LineListItem[];
  tasks: Task[];
  actionRequired: LineListItem[];
  quiet: LineListItem[];
}

export interface TeamHome {
  team: User[];
  attention: Task[];
  pipeline: {
    stage: number;
    stageName: string;
    waitingOn: string;
    count: number;
  }[];
  people: {
    user: User;
    openLines: number;
    escalated: number;
    overdue: number;
    oldestUntouched: {
      id: number;
      code: string;
      accountName: string;
      daysQuiet: number;
    } | null;
  }[];
  stalled: LineListItem[];
}

export interface SearchResult {
  accounts: {
    id: number;
    code: string;
    legalName: string;
    gstin: string | null;
    isProvisional: boolean;
    matchedOn: string;
  }[];
  /** v75: an opportunity is one product line */
  opportunities: LineListItem[];
}

const myHome = () => getRestClient<MyHome>(`${getApiBaseUrl()}/home`);
const teamHome = () => getRestClient<TeamHome>(`${getApiBaseUrl()}/team/home`);
const adminSummary = () =>
  getRestClient<{
    accounts: number;
    openLines: number;
    renewalsDue: number;
    openTickets: number;
    openTasks: number;
  }>(`${getApiBaseUrl()}/admin/summary`);
const search = (q: string) =>
  getRestClient<SearchResult>(`${getApiBaseUrl()}/search`, { params: { q } });

export default { myHome, teamHome, adminSummary, search };
