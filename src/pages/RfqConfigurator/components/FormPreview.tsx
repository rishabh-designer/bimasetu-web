import { Checkbox, Select } from 'antd';
import { useMemo, useRef, useState } from 'react';
import Button from '../../../components/Button';
import { RfqErrorSummary } from '../../../components/rfq/RfqBits';
import RfqFormView from '../../../components/rfq/RfqFormView';
import { Answers, ConfigOverview } from '../../../services/rfq';
import {
  recheckErrors,
  validateAnswer,
  validateForm,
  visibleQuestions,
} from '../../../utils/rfqForm';

/**
 * What the customer sees for a product, built from the live configuration. Answers here are a scratch pad (never
 * saved) so an Admin can try show-when rules and validation.
 */
export default function FormPreview({ data }: { data: ConfigOverview }) {
  const [productId, setProductId] = useState<number>(
    data.products.find((p) => p.status === 'ACTIVE')?.id ??
      data.products[0]?.id,
  );
  const [answers, setAnswersState] = useState<Answers>({});
  const answersRef = useRef<Answers>({});
  const setAnswers = (a: Answers) => {
    answersRef.current = a;
    setAnswersState(a);
  };
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showIds, setShowIds] = useState(true);
  const [checked, setChecked] = useState(false);
  const product = data.products.find((p) => p.id === productId);

  const questions = useMemo(() => {
    const qs = data.questions.filter(
      (q) => q.status === 'ACTIVE' && q.products.includes(productId),
    );
    const generic = qs.filter((q) => q.section === 'generic');
    const prod = qs.filter((q) => q.section === 'product');
    const groups: string[] = [];
    prod.forEach((q) => !groups.includes(q.group) && groups.push(q.group));
    return [
      ...generic,
      ...groups.flatMap((g) => prod.filter((q) => q.group === g)),
    ];
  }, [data.questions, productId]);
  const visible = visibleQuestions(questions, productId, answers);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span className="text-sm font-semibold">Product</span>
        <Select
          className="w-[300px]"
          value={productId}
          onChange={(v) => {
            setProductId(v);
            setAnswers({});
            setErrors({});
            setChecked(false);
          }}
          options={data.products
            .filter((p) => p.status === 'ACTIVE')
            .map((p) => ({
              value: p.id,
              label: `${p.name}(${data.questions.filter((q) => q.status === 'ACTIVE' && q.products.includes(p.id)).length})`,
            }))}
        />
        <Checkbox
          checked={showIds}
          onChange={(e) => setShowIds(e.target.checked)}
        >
          Show question IDs
        </Checkbox>
        <span className="text-sm text-neutral-500">
          {questions.length} questions · {visible.length} showing
        </span>
      </div>
      <div className="mx-auto grid max-w-[820px] gap-4">
        {checked && Object.keys(errors).length > 0 && (
          <RfqErrorSummary errors={errors} questions={visible} />
        )}
        {checked && !Object.keys(errors).length && (
          <div className="rounded-lg bg-success-50 px-4 py-3 text-sm">
            <strong>Every answer passes validation.</strong> On the real form
            this approves the RFQ and saves it as a new version.
          </div>
        )}
        <RfqFormView
          productId={productId}
          productName={product?.name || ''}
          questions={questions}
          visible={visible}
          answers={answers}
          errors={errors}
          showIds={showIds}
          onChange={(qid, v) => {
            const next = { ...answersRef.current, [qid]: v };
            answersRef.current = next;
            setAnswers(next);
            setErrors((e) => recheckErrors(e, questions, productId, next));
          }}
          onTouch={(qid) => {
            const q = questions.find((x) => x.questionId === qid);
            if (!q) return;
            // the latest answers, not this render's: a choice validates in the same tick it changes
            const cur = answersRef.current;
            const m = validateAnswer(
              q,
              cur[qid],
              cur,
              visibleQuestions(questions, productId, cur),
            );
            setErrors((e) => {
              const n = { ...e };
              if (m) n[qid] = m;
              else delete n[qid];
              return n;
            });
          }}
          onError={(qid, m) =>
            setErrors((e) => {
              const n = { ...e };
              if (m) n[qid] = m;
              else delete n[qid];
              return n;
            })
          }
          onUpload={async (_qid, f) => ({
            id: Date.now(),
            name: f.name,
            size: f.size,
          })}
        />
        <div className="flex justify-end gap-2 pb-4">
          <Button
            variant="secondary-neutral"
            onClick={() => {
              setAnswers({});
              setErrors({});
              setChecked(false);
            }}
          >
            Clear answers
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setErrors(validateForm(questions, productId, answers));
              setChecked(true);
              window.scrollTo({ top: 0 });
            }}
          >
            Check as if approving
          </Button>
        </div>
      </div>
    </div>
  );
}
