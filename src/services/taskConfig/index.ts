import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';

const base = () => `${getApiBaseUrl()}/tasks`;

export type TimeUnit = 'M' | 'H' | 'D';
export type TaskConfigKind = 'WEB' | 'STAGE' | 'TODO' | 'RENEW';
export type StopMode = 'LEAVE' | 'AFTER_N' | 'AFTER_PERIOD' | 'WHEN_TASK';
export type Team = 'RM' | 'ABM' | 'BOTH';
export type Route = 'BOTH' | 'DUA' | 'NON_DUA';
export type AbmStep =
  'PROSPECT' | 'NC' | 'MQL' | 'MEETING_SETUP' | 'MEETING_DONE';
/** The ABM steps a pre-sales task can be set up for, in journey order. */
export const ABM_STEPS: { code: AbmStep; name: string }[] = [
  { code: 'PROSPECT', name: 'Prospect' },
  { code: 'NC', name: 'Not Connected' },
  { code: 'MQL', name: 'MQL' },
  { code: 'MEETING_SETUP', name: 'Meeting Set-up' },
  { code: 'MEETING_DONE', name: 'Meeting Completed' },
];

/** A task in the Tasks master (prototype §4): a call task, a to-do, the website first call or the renewal to-do. */
export interface TaskConfig {
  id: number;
  code: string;
  kind: TaskConfigKind;
  type: 'CALL' | 'TODO';
  stage: number | null;
  stageName: string | null;
  /** A pre-sales task: the ABM step it is for (instead of a stage). */
  abmStage: AbmStep | null;
  section: 'PRE_SALES' | 'SALES' | 'POST_SALES';
  name: string;
  productIds: number[];
  route: Route;
  team: Team | null;
  dueN: number;
  dueUnit: TimeUnit;
  againN: number;
  againUnit: TimeUnit;
  maxPerDay: number;
  stopMode: StopMode;
  stopN: number | null;
  stopPeriodN: number | null;
  stopPeriodUnit: TimeUnit | null;
  stopTaskId: number | null;
  maxTasks: number;
  closeMode: 'STAGE' | 'DONE';
  daysBefore: number | null;
  escN: number;
  escUnit: TimeUnit;
  active: boolean;
  tasksCreated: number;
  roleText: string;
  explain: string;
}

export type CallOutcomeCode =
  | 'DECIDED'
  | 'CALLBACK'
  | 'CUSTOMER_ACT'
  | 'NEW_POC'
  | 'NOT_INTERESTED'
  | 'DEFERRED';

export interface OutcomeTask {
  outcome: CallOutcomeCode;
  label: string;
  desc: string;
  name: string | null;
  createsTask: boolean;
  active: boolean;
  dueN: number | null;
  dueUnit: TimeUnit | null;
  escN: number;
  escUnit: TimeUnit;
  productIds: number[];
  route: Route;
  explain: string;
}

export interface TasksMaster {
  stageTasks: TaskConfig[];
  outcomeTasks: OutcomeTask[];
}

export type TaskConfigPayload = Omit<
  TaskConfig,
  | 'id'
  | 'code'
  | 'type'
  | 'stageName'
  | 'section'
  | 'tasksCreated'
  | 'roleText'
  | 'explain'
>;

export type OutcomePayload = Pick<
  OutcomeTask,
  | 'name'
  | 'active'
  | 'dueN'
  | 'dueUnit'
  | 'escN'
  | 'escUnit'
  | 'productIds'
  | 'route'
>;

const list = () => getRestClient<TasksMaster>(`${base()}/config`);
const create = (body: TaskConfigPayload) =>
  getRestClient<{ id: number; list: TasksMaster }>(`${base()}/config`, {
    method: 'POST',
    body,
  });
const update = (id: number, body: TaskConfigPayload) =>
  getRestClient<{ id: number; list: TasksMaster }>(`${base()}/config/${id}`, {
    method: 'PUT',
    body,
  });
const setActive = (id: number, active: boolean) =>
  getRestClient<TasksMaster>(`${base()}/config/${id}/active`, {
    method: 'PATCH',
    body: { active },
  });
const remove = (id: number) =>
  getRestClient<{ closedTasks: number; list: TasksMaster }>(
    `${base()}/config/${id}`,
    { method: 'DELETE' },
  );
const updateOutcome = (outcome: CallOutcomeCode, body: OutcomePayload) =>
  getRestClient<TasksMaster>(`${base()}/outcomes/${outcome}`, {
    method: 'PUT',
    body,
  });

export default { list, create, update, setActive, remove, updateOutcome };
