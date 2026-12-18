import { App } from 'antd';
import { useMemo, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import taskService from '../../services/tasks';
import { Task } from '../../services/types';
import { errorMessage } from '../../utils/format';
import { announceProgress } from '../../lib/progress';
import { toast } from '../../components/Toast';

export function useTasks() {
  const { scope, user, workMode } = useAuth();
  const { message } = App.useApp();
  const api = useApi(() => taskService.list(scope), [scope]);
  const [filter, setFilter] = useState('ALL');
  const [adding, setAdding] = useState(false);

  // an ABM user sees the side they are on: prospects' tasks in Pre-sales, the rest in Post-sales
  const sideTasks = useMemo(
    () =>
      (api.data?.tasks || []).filter(
        (t) =>
          !workMode || (workMode === 'PRE' ? !!t.prospectId : !t.prospectId),
      ),
    [api.data, workMode],
  );
  const count = (s: string) => sideTasks.filter((t) => t.state === s).length;
  const filterOptions = [
    { label: 'All', value: 'ALL' },
    { label: `Escalated(${count('ESCALATED')})`, value: 'ESCALATED' },
    { label: `Overdue(${count('OVERDUE')})`, value: 'OVERDUE' },
    { label: `Due today(${count('DUE_TODAY')})`, value: 'DUE_TODAY' },
    { label: `Upcoming(${count('UPCOMING')})`, value: 'UPCOMING' },
  ];
  const visible = useMemo(
    () => sideTasks.filter((t) => filter === 'ALL' || t.state === filter),
    [sideTasks, filter],
  );

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast.success(ok);
      await api.reload();
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      return false;
    }
  };

  return {
    ...api,
    filter,
    setFilter,
    filterOptions,
    visible,
    adding,
    setAdding,
    userId: user?.id,
    showOwner: scope !== 'mine',
    canCloseEscalated: (t: Task) =>
      user?.role === 'ADMIN' || t.ownerManagerId === user?.id,
    complete: (id: number) =>
      act(() => taskService.complete(id), 'Task done').then(
        (done) => done && announceProgress('small'),
      ),
    closeEscalated: (id: number) =>
      act(() => taskService.closeEscalated(id), 'Escalated task closed'),
    add: async (title: string, dueAt: string) => {
      try {
        await taskService.create({ title, dueAt });
        toast.success('Task added');
        await api.reload();
        return true;
      } catch (e) {
        toast.error(errorMessage(e));
        return false;
      }
    },
  };
}
