import { App } from 'antd';
import { useCallback, useState } from 'react';
import { useApi } from '../../hooks/useApi';
import rfqService, {
  ConfigOverview,
  QuestionDraft,
  RfqQuestion,
} from '../../services/rfq';
import { errorMessage } from '../../utils/format';
import { toast } from '../../components/Toast';

export type Editing = { mode: 'new' | 'edit'; draft: QuestionDraft } | null;

export const blankQuestion = (
  group: string,
  productId?: number,
): QuestionDraft => ({
  section: 'product',
  group,
  label: '',
  help: '',
  answerType: 'text',
  format: '',
  options: [],
  tableColumns: [{ name: 'Column 1', type: 'text' }],
  tableRows: [],
  required: true,
  prefillRule: 'fresh',
  showWhen: null,
  prefillSources: [],
  products: productId ? [productId] : [],
  status: 'ACTIVE',
});

export const toDraft = (q: RfqQuestion): QuestionDraft =>
  JSON.parse(JSON.stringify(q));

/** The configurator: load everything once; every command returns the fresh overview. Saves go live at once. */
export function useRfqConfig() {
  const { message } = App.useApp();
  const { data, loading, error, setData, reload } = useApi(
    () => rfqService.overview(),
    [],
  );
  const log = useApi(() => rfqService.changeLog(), []);
  const [editing, setEditing] = useState<Editing>(null);
  const [busy, setBusy] = useState(false);
  const [lastChanged, setLastChanged] = useState<string | null>(null);

  const run = useCallback(
    async (
      fn: () => Promise<{ overview: ConfigOverview; question?: RfqQuestion }>,
      success: string,
      after?: (q?: RfqQuestion) => void,
    ) => {
      setBusy(true);
      try {
        const res = await fn();
        setData(res.overview);
        if (res.question) setLastChanged(res.question.questionId);
        toast.success(success);
        log.reload();
        after?.(res.question);
        return true;
      } catch (e: any) {
        toast.error(errorMessage(e));
        if (e?.code === 'VERSION_CONFLICT') reload();
        return false;
      } finally {
        setBusy(false);
      }
    },
    [message, setData, log, reload],
  );

  const saveQuestion = (draft: QuestionDraft) => {
    const n = draft.products.length;
    const where = `${n} product form${n === 1 ? '' : 's'}`;
    return draft.questionId
      ? run(
          () => rfqService.updateQuestion(draft.questionId!, draft),
          `Saved. Live on ${where}.`,
          () => setEditing(null),
        )
      : run(
          () => rfqService.createQuestion(draft),
          `Added. Live on ${where}.`,
          () => setEditing(null),
        );
  };

  const setStatus = (q: QuestionDraft, retire: boolean) =>
    run(
      () => rfqService.setStatus(q.questionId!, retire),
      retire
        ? "Retired. It's gone from new RFQs; approved RFQs still show it."
        : 'Restored to its product forms.',
      () => setEditing(null),
    );

  const move = (q: QuestionDraft, dir: -1 | 1) =>
    run(
      () => rfqService.move(q.questionId!, dir),
      'Display order updated.',
      (fresh) => {
        if (fresh)
          setEditing((e) =>
            e ? { ...e, draft: { ...e.draft, sortOrder: fresh.sortOrder } } : e,
          );
      },
    );

  const toggle = (questionId: string, productId: number, on: boolean) =>
    run(
      () => rfqService.setMapping(questionId, productId, on),
      on ? 'Added to the form.' : 'Removed from the form.',
    );

  /** From the BK product master (bkProductId), or by name only when BimaSetu is not connected to it. */
  const addProduct = (
    body: { bkProductId?: number; name?: string; copyFrom?: number },
    label: string,
  ) =>
    run(
      () => rfqService.addProduct(body),
      `${label} added. Tick questions in its column on the Product matrix to build its form.`,
    );

  const linkProduct = (productId: number, bkProductId: number | null) =>
    run(
      () => rfqService.linkProduct(productId, bkProductId),
      bkProductId
        ? 'Linked - the name now follows the BK product master.'
        : 'Unlinked from the BK product master.',
    );

  const setProductStatus = (productId: number, retire: boolean) =>
    run(
      () => rfqService.setProductStatus(productId, retire),
      retire
        ? 'Form retired. RFQs already made from it keep working.'
        : 'Form restored.',
    );

  const syncProducts = async () => {
    setBusy(true);
    try {
      const res = await rfqService.syncProducts();
      setData(res.overview);
      log.reload();
      const parts = [
        `${res.renamed.length} renamed`,
        ...(res.missing.length
          ? [`${res.missing.length} no longer in BK`]
          : []),
        ...(res.failed.length
          ? [`${res.failed.length} could not be renamed`]
          : []),
      ];
      (res.missing.length || res.failed.length
        ? toast.warning
        : toast.success)(
        `Synced ${res.linked} linked products · ${parts.join(' · ')}`,
      );
      return res;
    } catch (e) {
      toast.error(errorMessage(e));
      return null;
    } finally {
      setBusy(false);
    }
  };

  return {
    data,
    loading,
    error,
    log,
    editing,
    setEditing,
    busy,
    lastChanged,
    saveQuestion,
    setStatus,
    move,
    toggle,
    addProduct,
    linkProduct,
    setProductStatus,
    syncProducts,
  };
}

export type RfqConfigOps = ReturnType<typeof useRfqConfig>;
