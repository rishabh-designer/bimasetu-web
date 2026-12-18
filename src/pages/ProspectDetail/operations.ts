import { App } from 'antd';
import { useState } from 'react';
import { useApi } from '../../hooks/useApi';
import prospectService, {
  CommandResult,
  ProspectCommand,
} from '../../services/prospects';
import { ProspectMeta } from '../../services/types';
import { errorMessage } from '../../utils/format';
import { toast } from '../../components/Toast';

let metaCache: ProspectMeta | null = null;

/** The ABM team's lists (dispositions, reasons, sources). Loaded once per session. */
export function useProspectMeta() {
  return useApi(async () => {
    if (!metaCache) metaCache = await prospectService.meta();
    return metaCache;
  }, []);
}

/** A form opened on the prospect page: the action, plus what a call hands to the next form. */
export interface OpenForm {
  action: string;
  via?: 'call';
  picked?: boolean;
  outcomes?: string[];
}

export function useProspect(id: number) {
  const { message } = App.useApp();
  const api = useApi(() => prospectService.get(id), [id]);
  const [form, setForm] = useState<OpenForm | null>(null);
  const [busy, setBusy] = useState(false);

  /** Runs a command; on success refreshes the page, shows the toast and opens the follow-up form (if any). */
  const run = async (
    name: ProspectCommand,
    body: Record<string, unknown>,
    getToastText?: (r: CommandResult) => string | null,
  ) => {
    setBusy(true);
    try {
      const r = await prospectService.command(id, name, {
        ...body,
        version: api.data?.version,
      });
      api.setData(r.prospect);
      const t = getToastText ? getToastText(r) : null;
      if (t) toast.success(t);
      return r;
    } catch (e) {
      toast.error(errorMessage(e));
      if ((e as any)?.code === 'VERSION_CONFLICT') api.reload();
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { ...api, form, setForm, busy, run };
}
