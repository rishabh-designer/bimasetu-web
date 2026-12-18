import getRestClient from '../../utils/getRestClient';
import { getApiBaseUrl } from '../../utils/runtime-config';
import { Scope, Task } from '../types';

const base = () => `${getApiBaseUrl()}/tasks`;

const list = (scope?: Scope) =>
  getRestClient<{ tasks: Task[]; counts: Record<string, number> }>(base(), {
    params: { scope },
  });
const create = (body: { title: string; dueAt: string; lineId?: number }) =>
  getRestClient<Task>(base(), { method: 'POST', body });
const complete = (id: number) =>
  getRestClient<Task>(`${base()}/${id}/done`, { method: 'POST' });
const closeEscalated = (id: number, note?: string) =>
  getRestClient<Task>(`${base()}/${id}/close-escalated`, {
    method: 'POST',
    body: { note },
  });

export default {
  list,
  create,
  complete,
  closeEscalated,
};
