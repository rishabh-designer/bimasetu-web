import { App } from 'antd';
import { useCallback, useMemo, useState } from 'react';
import { useRfqDraft } from '../../components/rfq/useRfqDraft';
import { useApi } from '../../hooks/useApi';
import rfqService, {
  Answers,
  PlacementInput,
  RfqDetail,
  RfqVersionView,
} from '../../services/rfq';
import { errorMessage } from '../../utils/format';
import { toast } from '../../components/Toast';
import {
  downloadAuthenticatedFile,
  openAuthenticatedFile,
} from '../../utils/getRestClient';

/** The RM's view of one RFQ: co-fill the draft, share the link, edit after approval, send to Bima Placement. */
export function useRfqWorkspace(id: number) {
  const { modal } = App.useApp();
  const {
    data: rfq,
    loading,
    error,
    reload,
    setData,
  } = useApi(() => rfqService.get(id), [id]);
  const [busy, setBusy] = useState<string | null>(null);
  const [versionView, setVersionView] = useState<RfqVersionView | null>(null);
  const [showIds, setShowIds] = useState(false);

  const save = useCallback(
    (answers: Answers) => rfqService.saveDraft(id, answers),
    [id],
  );
  const fetchLatest = useCallback(async () => {
    const r = await rfqService.get(id);
    if (!r.permissions.canEdit) {
      setData(r);
      return null;
    }
    return { answers: r.answers, lastSaved: r.lastSaved };
  }, [id, setData]);

  const draft = useRfqDraft({
    productId: rfq?.product.id || 0,
    questions: rfq?.questions || [],
    initialAnswers: useMemo(() => rfq?.answers || {}, [rfq]),
    initialLastSaved: rfq?.lastSaved || null,
    editable: !!rfq?.permissions.canEdit,
    save,
    fetchLatest,
  });

  const act = useCallback(
    async (key: string, fn: () => Promise<RfqDetail>, success: string) => {
      setBusy(key);
      try {
        const res = await fn();
        setData(res);
        toast.success(success);
        return res;
      } catch (e) {
        toast.error(errorMessage(e));
        return null;
      } finally {
        setBusy(null);
      }
    },
    [setData],
  );

  const [sendOpen, setSendOpen] = useState(false);
  const sendToPlacement = async (body: PlacementInput) =>
    !!(await act(
      'send',
      () => rfqService.send(id, body),
      'Sent to Bima Placement - the RFQ is locked',
    ));

  const reopen = () =>
    modal.confirm({
      closable: true,
      title: 'Edit the approved RFQ?',
      content:
        'The RFQ goes back to the customer as Awaiting re-approval. It cannot be sent to Bima Placement until the customer approves again, which creates the next version.',
      okText: 'Edit',
      onOk: () =>
        act(
          'reopen',
          () => rfqService.reopen(id),
          'Reopened - the customer must approve again',
        ),
    });

  const resend = async () => {
    const res = await act('email', () => rfqService.resendEmail(id), 'Done');
    if (res?.email && !res.email.sent)
      toast.warning(
        `The email was not sent (${res.email.reason}). Copy the link and share it.`,
      );
    else if (res?.email?.sent)
      toast.success(`Link emailed to ${res.emailTo}`);
  };

  const copyLink = async () => {
    if (!rfq?.link) return;
    try {
      await navigator.clipboard.writeText(rfq.link);
      toast.success('Link copied');
    } catch {
      toast.info(rfq.link);
    }
  };

  const openVersion = async (v: number) => {
    try {
      setVersionView(await rfqService.version(id, v));
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const upload = useCallback(
    (qid: string, file: File) => rfqService.upload(id, qid, file),
    [id],
  );
  const openFile = useCallback(
    (fileId: number) =>
      openAuthenticatedFile(rfqService.fileUrl(id, fileId)).catch((e) =>
        toast.error(errorMessage(e)),
      ),
    [id],
  );

  /**
   * The RFQ as a PDF. `version` picks an approved version; without it, the approved version when the RFQ is approved
   * or sent, else the answers as they stand (a draft).
   */
  const downloadPdf = useCallback(
    async (version?: number) => {
      const v =
        version ??
        (rfq && (rfq.status === 'APPROVED' || rfq.status === 'SENT')
          ? rfq.currentVersion
          : null);
      const key = version ? `pdf-${version}` : 'pdf';
      setBusy(key);
      try {
        await downloadAuthenticatedFile(
          rfqService.pdfUrl(id, v),
          `${rfq?.code || 'RFQ'}${v ? `-v${v}` : '-draft'}.pdf`,
        );
      } catch (e) {
        toast.error(errorMessage(e));
      } finally {
        setBusy(null);
      }
    },
    [id, rfq],
  );

  return {
    rfq,
    loading,
    error,
    reload,
    draft,
    busy,
    sendOpen,
    openSend: () => setSendOpen(true),
    closeSend: () => setSendOpen(false),
    sendToPlacement,
    reopen,
    resend,
    copyLink,
    versionView,
    openVersion,
    closeVersion: () => setVersionView(null),
    showIds,
    setShowIds,
    upload,
    openFile,
    downloadPdf,
  };
}
