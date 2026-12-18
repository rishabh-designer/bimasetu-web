import { App } from 'antd';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApi } from '../../hooks/useApi';
import mastersService, { Calendar } from '../../services/masters';
import { errorMessage } from '../../utils/format';
import { toast } from '../../components/Toast';

export function useCalendarSettings() {
  const { user, refreshMasters } = useAuth();
  const { message } = App.useApp();
  const calendar = useApi(() => mastersService.calendar(), []);
  const settings = useApi(() => mastersService.settings(), []);
  const [saving, setSaving] = useState(false);
  const isAdmin = user?.role === 'ADMIN';

  const saveCalendar = async (c: Calendar) => {
    setSaving(true);
    try {
      calendar.setData(await mastersService.updateCalendar(c));
      toast.success('Working calendar saved - every clock uses it from now');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const saveSettings = async (values: Record<string, number>) => {
    setSaving(true);
    try {
      settings.setData(await mastersService.updateSettings(values));
      await refreshMasters();
      toast.success('Thresholds saved');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };
  return { calendar, settings, saving, isAdmin, saveCalendar, saveSettings };
}
