import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Answers,
  LastSaved,
  RfqQuestion,
  SaveResult,
} from '../../services/rfq';
import { errorMessage } from '../../utils/format';
import {
  recheckErrors,
  validateAnswer,
  validateForm,
  visibleQuestions,
} from '../../utils/rfqForm';

const AUTOSAVE_MS = 1000;
const REFRESH_MS = 15000;

export type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

/**
 * One RFQ draft being filled — by the customer (link) or the RM (Bima Setu). Autosaves ~1 s after typing stops,
 * validates a field when it is left, and picks up the other side's saves while nothing is being typed (co-filling:
 * the last save wins).
 */
export function useRfqDraft(opts: {
  productId: number;
  questions: RfqQuestion[];
  initialAnswers: Answers;
  initialLastSaved: LastSaved | null;
  editable: boolean;
  save: (answers: Answers) => Promise<SaveResult>;
  /** Re-reads the server's draft (for the other party's edits). */
  fetchLatest?: () => Promise<{
    answers: Answers;
    lastSaved: LastSaved | null;
  } | null>;
}) {
  const { productId, questions, editable, save, fetchLatest } = opts;
  const [answers, setAnswers] = useState<Answers>(opts.initialAnswers || {});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [lastSaved, setLastSaved] = useState<LastSaved | null>(
    opts.initialLastSaved,
  );
  const [state, setState] = useState<SaveState>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const lastSavedRef = useRef(lastSaved);
  lastSavedRef.current = lastSaved;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<Promise<unknown> | null>(null);
  const again = useRef(false);
  const lastEdit = useRef(0);

  // a new RFQ (or a reload) replaces the draft
  useEffect(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    setAnswers(opts.initialAnswers || {});
    setLastSaved(opts.initialLastSaved);
    setErrors({});
    setState('idle');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.initialAnswers]);

  const visible = useMemo(
    () => visibleQuestions(questions, productId, answers),
    [questions, productId, answers],
  );

  const doSave = useCallback(async (): Promise<boolean> => {
    if (inFlight.current) {
      again.current = true;
      await inFlight.current;
      return true;
    }
    setState('saving');
    const p = save(answersRef.current)
      .then((res) => {
        setLastSaved(res.lastSaved);
        setSaveError(null);
        setState(again.current ? 'dirty' : 'saved');
        return true;
      })
      .catch((e) => {
        setSaveError(errorMessage(e));
        setState('error');
        return false;
      });
    inFlight.current = p;
    const ok = await p;
    inFlight.current = null;
    if (again.current) {
      again.current = false;
      return doSave();
    }
    return ok;
  }, [save]);

  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      doSave();
    }, AUTOSAVE_MS);
  }, [doSave]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  /** One answer changed. Choices re-validate at once if they showed an error. */
  const setAnswer = useCallback(
    (qid: string, value: any) => {
      if (!editable) return;
      lastEdit.current = Date.now();
      // built from the ref, not inside a state updater, so the errors below see this answer straight away
      const next = { ...answersRef.current, [qid]: value };
      answersRef.current = next;
      setAnswers(next);
      setErrors((prev) => recheckErrors(prev, questions, productId, next));
      setState('dirty');
      schedule();
    },
    [editable, schedule, questions, productId],
  );

  /** On leaving a field: show that field's error inline. */
  const touch = useCallback(
    (qid: string) => {
      const q = questions.find((x) => x.questionId === qid);
      if (!q) return;
      const cur = answersRef.current;
      const vis = visibleQuestions(questions, productId, cur);
      const m = validateAnswer(q, cur[qid], cur, vis);
      setErrors((prev) => {
        const next = { ...prev };
        if (m) next[qid] = m;
        else delete next[qid];
        return next;
      });
    },
    [questions, productId],
  );

  const setError = useCallback((qid: string, message: string | null) => {
    setErrors((prev) => {
      const next = { ...prev };
      if (message) next[qid] = message;
      else delete next[qid];
      return next;
    });
  }, []);

  /** Save draft button: saves now. */
  const saveNow = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    return doSave();
  }, [doSave]);

  /** Full validation of every visible question (before approval). */
  const validateAll = useCallback(() => {
    const errs = validateForm(questions, productId, answersRef.current);
    setErrors(errs);
    return errs;
  }, [questions, productId]);

  // co-filling: pick up the other side's saves while idle
  useEffect(() => {
    if (!fetchLatest || !editable) return;
    const t = setInterval(async () => {
      if (
        timer.current ||
        inFlight.current ||
        Date.now() - lastEdit.current < REFRESH_MS ||
        document.hidden
      )
        return;
      try {
        const latest = await fetchLatest();
        if (!latest || !latest.lastSaved) return;
        if (lastSavedRef.current?.at === latest.lastSaved.at) return;
        // something was typed while the request was out: keep it
        if (timer.current || inFlight.current) return;
        answersRef.current = latest.answers;
        setAnswers(latest.answers);
        setLastSaved(latest.lastSaved);
      } catch {
        // a missed refresh is retried on the next tick
      }
    }, REFRESH_MS);
    return () => clearInterval(t);
  }, [fetchLatest, editable]);

  return {
    answers,
    setAnswers,
    visible,
    errors,
    setErrors,
    setError,
    setAnswer,
    touch,
    saveNow,
    validateAll,
    lastSaved,
    state,
    saveError,
  };
}
