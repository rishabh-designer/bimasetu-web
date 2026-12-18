import { BkAnswer, BkQuestion } from '../services/types';

/**
 * BK's L1 form rules, as BK's website runs them (and bimasetu-api js/utils/BkL1.js, which must agree):
 *  - a top-level question always shows; a follow-up shows when its parent shows and the parent's answerId equals
 *    the follow-up's `when` (BK's enableWhenParentAnswerIs);
 *  - the fire form's building value shows only for an owner;
 *  - every shown question is required unless optional; an upload is never asked here.
 */
const first = (v: any) => (Array.isArray(v) ? v[0] : v);

export function answered(a?: BkAnswer | null): boolean {
  if (!a) return false;
  const v = a.answerText;
  if (v === null || v === undefined) return false;
  if (Array.isArray(v))
    return v.some(
      (x) => x !== null && x !== undefined && String(x).trim() !== '',
    );
  if (typeof v === 'object')
    return Object.values(v).some(
      (x: any) =>
        x !== null &&
        x !== undefined &&
        x !== '' &&
        x !== false &&
        !(typeof x === 'object' && !Object.keys(x).length),
    );
  return String(v).trim() !== '';
}

export interface Shown {
  q: BkQuestion;
  depth: number;
}

/** The questions the form shows for these answers, in order, with their depth (follow-ups indent). */
export function visible(
  questions: BkQuestion[],
  answers: Record<string, BkAnswer>,
): Shown[] {
  let owner: BkQuestion | null = null;
  const find = (list: BkQuestion[]) =>
    list.forEach((q) => {
      if (q.schema === 'mx_fire_owner_or_tenant') owner = q;
      find(q.children || []);
    });
  find(questions);
  const ownerQ = owner as BkQuestion | null;
  const ownerSays = ownerQ
    ? String(first(answers[ownerQ.id]?.answerText) || '')
        .trim()
        .toLowerCase()
    : null;
  const out: Shown[] = [];
  const go = (
    list: BkQuestion[],
    shownParent: boolean,
    parent: BkQuestion | null,
    depth: number,
  ) =>
    list.forEach((q) => {
      let shown = shownParent;
      if (shown && parent) {
        const pa = answers[parent.id];
        shown =
          !!pa && q.when !== null && String(first(pa.answerId)) === q.when;
      }
      if (shown && q.schema === 'mx_fire_building_value' && ownerQ)
        shown = ownerSays === 'owner';
      if (shown) out.push({ q, depth });
      go(q.children || [], shown, q, depth + 1);
    });
  go(questions, true, null, 0);
  return out;
}

export function missing(
  questions: BkQuestion[],
  answers: Record<string, BkAnswer>,
): BkQuestion[] {
  return visible(questions, answers)
    .map((s) => s.q)
    .filter(
      (q) => !q.optional && q.type !== 'file' && !answered(answers[q.id]),
    );
}
