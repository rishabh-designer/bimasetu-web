import { App } from 'antd';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../../hooks/useApi';
import prospectService, {
  AddProspectPayload,
  BulkRow,
} from '../../services/prospects';
import { errorMessage, toTitleCase } from '../../utils/format';
import { toast } from '../../components/Toast';

export function useProspectList(q: string, ownerId?: number) {
  return useApi(
    () => prospectService.list({ q: q || undefined, ownerId }),
    [q, ownerId],
  );
}

export function useAddProspect(onDone: () => void) {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const add = async (body: AddProspectPayload) => {
    setBusy(true);
    setError(null);
    try {
      const p = await prospectService.add(body);
      toast.success(
        `Prospect added - ${p.code} · ${toTitleCase(p.company)} is in Prospect.`,
      );
      onDone();
      navigate(`/prospects/${p.id}`);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return { add, busy, error, setError };
}

/** Bulk upload: preview first (valid rows and the error file), then add the valid rows. */
export function useBulkUpload(onDone: () => void) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<{ name: string; csv: string } | null>(null);
  const [preview, setPreview] = useState<{
    ok: BulkRow[];
    bad: BulkRow[];
  } | null>(null);

  const load = async (name: string, csv: string) => {
    setBusy(true);
    setError(null);
    try {
      const r = await prospectService.bulk({ csv, fileName: name });
      setFile({ name, csv });
      setPreview(r);
    } catch (e) {
      setError(errorMessage(e));
      setPreview(null);
    } finally {
      setBusy(false);
    }
  };
  const commit = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const r = await prospectService.bulk({
        csv: file.csv,
        fileName: file.name,
        commit: true,
      });
      toast.success(
        `${r.added} prospect${r.added === 1 ? '' : 's'} added${r.bad.length ? ` · ${r.bad.length} row(s) failed` : ''}`,
      );
      reset();
      onDone();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const reset = () => {
    setFile(null);
    setPreview(null);
    setError(null);
  };
  return { busy, error, file, preview, load, commit, reset };
}
