import { useCallback, useMemo, useState } from 'react';
import { useRfqDraft } from '../../components/rfq/useRfqDraft';
import { useApi } from '../../hooks/useApi';
import rfqService, { Answers, RfqDetail } from '../../services/rfq';
import { errorMessage } from '../../utils/format';

/** The customer's RFQ link: load by token, co-fill with the RM, approve. No login. */
export function useCustomerRfq(token: string) {
  const { data, loading, error, setData } = useApi(
    () => rfqService.publicGet(token),
    [token],
  );
  const [approving, setApproving] = useState(false);
  const [banner, setBanner] = useState<
    { kind: 'errors' } | { kind: 'fail'; message: string } | null
  >(null);

  const save = useCallback(
    (answers: Answers) => rfqService.publicSave(token, answers),
    [token],
  );
  const fetchLatest = useCallback(async () => {
    const r = await rfqService.publicGet(token);
    if (!r.permissions.canEdit) {
      setData(r);
      return null;
    }
    return { answers: r.answers, lastSaved: r.lastSaved };
  }, [token, setData]);

  const draft = useRfqDraft({
    productId: data?.product.id || 0,
    questions: data?.questions || [],
    initialAnswers: useMemo(() => data?.answers || {}, [data]),
    initialLastSaved: data?.lastSaved || null,
    editable: !!data?.permissions.canEdit,
    save,
    fetchLatest,
  });

  const upload = useCallback(
    (qid: string, file: File) => rfqService.publicUpload(token, qid, file),
    [token],
  );
  const openFile = useCallback(
    (fileId: number) =>
      window.open(
        rfqService.publicFileUrl(token, fileId),
        '_blank',
        'noopener',
      ),
    [token],
  );

  /** Approve and submit: full validation here first, then the server runs it again. */
  const approve = useCallback(async () => {
    const errs = draft.validateAll();
    if (Object.keys(errs).length) {
      setBanner({ kind: 'errors' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setApproving(true);
    try {
      const res: RfqDetail = await rfqService.publicApprove(
        token,
        draft.answers,
      );
      setBanner(null);
      setData(res);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e: any) {
      const serverErrors = e?.details?.errors as
        Record<string, string> | undefined;
      if (serverErrors) {
        draft.setErrors(serverErrors);
        setBanner({ kind: 'errors' });
      } else {
        setBanner({ kind: 'fail', message: errorMessage(e) });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setApproving(false);
    }
  }, [draft, token, setData]);

  return {
    rfq: data,
    loading,
    error,
    draft,
    approve,
    approving,
    banner,
    upload,
    openFile,
  };
}
