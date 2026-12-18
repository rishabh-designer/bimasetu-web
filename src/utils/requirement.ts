import { Question } from '../services/types';

/**
 * The questions that apply, the same rule as the API (bimasetu-api js/utils/Requirement.js): a follow-up shows
 * only while its parent shows and the parent's answer is its `dependsValue` — 'Y' / 'N' for a yes/no parent, the
 * option for a pick (BK's follow-ups), 'Y' when none is given.
 */
export function applicableQuestions(
  questions: Question[],
  answerOf: (key: string) => unknown,
): Question[] {
  const byKey = new Map(questions.map((q) => [q.key, q]));
  const memo = new Map<string, boolean>();
  const shows = (q: Question, depth: number): boolean => {
    if (memo.has(q.key)) return memo.get(q.key)!;
    let ok = true;
    if (q.dependsOn) {
      const parent = byKey.get(q.dependsOn);
      const want = (q.dependsValue ?? 'Y').toLowerCase();
      ok =
        String(answerOf(q.dependsOn) ?? '')
          .trim()
          .toLowerCase() === want &&
        (!parent || depth > 20 || shows(parent, depth + 1));
    }
    memo.set(q.key, ok);
    return ok;
  };
  return questions.filter((q) => shows(q, 0));
}
