import { App } from 'antd';
import { useMemo, useState } from 'react';
import { useApi } from '../../hooks/useApi';
import homeService from '../../services/home';
import taskService from '../../services/tasks';
import { errorMessage } from '../../utils/format';
import { toast } from '../../components/Toast';

export function useTeamHome() {
  const { message } = App.useApp();
  const { data, loading, error, reload } = useApi(
    () => homeService.teamHome(),
    [],
  );
  const [closing, setClosing] = useState<number | null>(null);

  /** Grouped by who the line waits on: on us · on the client · on the insurer. */
  const groups = useMemo(() => {
    const keys = ['US', 'CLIENT', 'INSURER'];
    return keys.map((k) => {
      const rows = (data?.pipeline || []).filter((p) => p.waitingOn === k);
      return { key: k, rows, total: rows.reduce((s, r) => s + r.count, 0) };
    });
  }, [data]);

  const closeEscalated = async (id: number) => {
    setClosing(id);
    try {
      await taskService.closeEscalated(id);
      toast.success('Escalated task closed');
      await reload();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setClosing(null);
    }
  };
  return { data, loading, error, closing, closeEscalated, groups };
}
