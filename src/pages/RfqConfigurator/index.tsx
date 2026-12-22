import { Alert, Skeleton, Tabs } from 'antd';
import { useSearchParams } from 'react-router-dom';
import Card from '../../components/Card';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import { fmtDateTime } from '../../utils/format';
import FormPreview from './components/FormPreview';
import ProductMatrix from './components/ProductMatrix';
import ProductsTab from './components/ProductsTab';
import QuestionEditor from './components/QuestionEditor';
import QuestionList from './components/QuestionList';
import { blankQuestion, toDraft, useRfqConfig } from './operations';

/**
 * The RFQ question configurator (PRD "Question configurator"). Bima Setu Admins only. Every save goes live
 * immediately, with no approval step, and is versioned and logged.
 */
export default function RfqConfiguratorPage() {
  const op = useRfqConfig();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'questions';
  const { data } = op;

  if (op.loading && !data) return <Skeleton active paragraph={{ rows: 12 }} />;
  if (op.error && !data)
    return (
      <Alert
        type="error"
        showIcon
        message="Could not load the configurator"
        description={op.error.message}
      />
    );
  if (!data) return null;

  const active = data.questions.filter((q) => q.status === 'ACTIVE').length;
  const forms = data.products.filter((p) => p.status === 'ACTIVE').length;
  const log = op.log.data || [];
  return (
    <>
      <PageHeader
        title="RFQ Questions"
        subtitle={`${active} active questions · ${forms} product forms · changes go live on save`}
      />
      <Card>
        <Tabs
          className="bk-tabs"
          activeKey={tab}
          onChange={(k) => {
            setParams({ tab: k });
            if (k !== 'questions') op.setEditing(null);
          }}
          items={[
            {
              key: 'questions',
              label: 'Questions',
              children: op.editing ? (
                <QuestionEditor
                  key={op.editing.draft.questionId || 'new'}
                  data={data}
                  mode={op.editing.mode}
                  initial={op.editing.draft}
                  busy={op.busy}
                  onSave={op.saveQuestion}
                  onCancel={() => op.setEditing(null)}
                  onMove={op.move}
                  onSetStatus={op.setStatus}
                />
              ) : (
                <QuestionList
                  data={data}
                  lastChanged={op.lastChanged}
                  onEdit={(q) =>
                    op.setEditing({ mode: 'edit', draft: toDraft(q) })
                  }
                  onNew={() =>
                    op.setEditing({
                      mode: 'new',
                      draft: blankQuestion(
                        data.groups.find((g) =>
                          data.questions.some(
                            (q) => q.group === g && q.section === 'product',
                          ),
                        ) || '',
                      ),
                    })
                  }
                />
              ),
            },
            {
              key: 'matrix',
              label: 'Product Matrix',
              children: (
                <ProductMatrix
                  data={data}
                  busy={op.busy}
                  onToggle={op.toggle}
                />
              ),
            },
            {
              key: 'products',
              label: `Products(${forms})`,
              children: <ProductsTab data={data} op={op} />,
            },
            {
              key: 'log',
              label: `Change Log(${log.length})`,
              children: log.length ? (
                <ul className="m-0 grid list-none gap-2.5 p-0">
                  {log.map((l) => (
                    <li
                      key={l.id}
                      className="border-0 border-l-[3px] border-solid border-primary-400 py-0.5 pl-3"
                    >
                      <span>
                        {l.questionId && <b>{l.questionId} · </b>}
                        {l.change}
                      </span>
                      <small className="block text-neutral-500">
                        {l.actorName} · {fmtDateTime(l.at)}
                      </small>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  title="No changes yet"
                  body="Edit a question, tick a box in the product matrix or add a product, and every change is listed here."
                />
              ),
            },
            {
              key: 'preview',
              label: 'Form Preview',
              children: <FormPreview data={data} />,
            },
          ]}
        />
      </Card>
    </>
  );
}
