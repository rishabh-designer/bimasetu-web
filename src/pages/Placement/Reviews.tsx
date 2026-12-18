import { Alert, App, Form, Input, Modal, Select, Skeleton } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../../components/Button';
import { Chip } from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import placementService, { PlacementReviews, ReviewItem } from '../../services/placement';
import { errorMessage, fmtDateTime, toTitleCase } from '../../utils/format';
import { ApiError } from '../../utils/getRestClient';
import HomeTabs from '../Home/HomeTabs';
import { toast } from '../../components/Toast';

const BASIS: Record<string, string> = {
  conversation: 'On the thread',
  sender: 'Matched on the sender only',
  subject_tag: 'Case reference in the subject',
  candidates: 'Sender on several threads',
};

/**
 * Manual Review (design: Screens, /placement/reviews): insurer mail the rules were not sure of, or could not place.
 * Confirm what it is (and its thread), or dismiss it. An executive sees their cases' mail and unmatched mail.
 */
export default function PlacementReviewsPage() {
  const { message } = App.useApp();
  const [scope, setScope] = useState<'mine' | 'unmatched' | 'all'>('mine');
  const [data, setData] = useState<PlacementReviews | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [confirming, setConfirming] = useState<ReviewItem | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    placementService
      .reviews(scope)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch(setError);
  }, [scope]);
  useEffect(load, [load]);

  const dismiss = (item: ReviewItem) => {
    let reason = '';
    Modal.confirm({
      closable: true,
      title: 'Dismiss this mail?',
      content: (
        <Input placeholder="Why (optional)" maxLength={200} onChange={(e) => (reason = e.target.value)} />
      ),
      okText: 'Dismiss',
      onOk: async () => {
        try {
          setData(await placementService.dismissReview(item.id, reason));
          toast.success('Dismissed');
        } catch (e) {
          toast.error(errorMessage(e));
        }
      },
    });
  };

  return (
    <>
      <PageHeader title="Manual Review" subtitle="Insurer mail to confirm, place on a thread, or dismiss" />
      {error && <Alert type="error" showIcon message={error.message} className="mb-4" />}
      {/* Whose mail: the page's one split, so tabs, on the right as on Home; the mails under them, unboxed */}
      <HomeTabs
        value={scope}
        onChange={(v) => setScope(v as typeof scope)}
        tabs={[
          { label: 'My cases', key: 'mine' },
          { label: 'Unmatched', key: 'unmatched' },
          { label: 'All', key: 'all' },
        ]}
      >
        <section className="flex flex-col px-3 py-6">
          {!data && !error && <Skeleton active />}
          {data && !data.items.length && <EmptyState title="Nothing to review" body="Insurer mail the rules are sure of goes straight to its thread." />}
          {data?.items.map((item) => (
            <div key={item.id} className="border-0 border-t border-solid border-neutral-100 py-3 first:border-t-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{item.subject}</span>
                    {item.classificationLabel && (
                      <Chip tone="amber">
                        {item.classificationLabel}?{item.confidence !== null ? ` ${Math.round(item.confidence * 100)}%` : ''}
                      </Chip>
                    )}
                    {item.caseCode ? (
                      <Link to={`/placement/cases/${item.caseId}`} className="text-primary-400">
                        {item.caseCode}
                        {item.threadRef ? ` / ${item.threadRef}` : ''}
                      </Link>
                    ) : (
                      <Chip>Unmatched</Chip>
                    )}
                  </div>
                  <div className="text-xs text-neutral-500">
                    {item.from} · {fmtDateTime(item.at)}
                    {toTitleCase(item.accountName) ? ` · ${toTitleCase(item.accountName)}` : ''}
                    {item.basis ? ` · ${BASIS[item.basis] || item.basis}` : ''}
                    {item.reason ? ` · ${item.reason}` : ''}
                  </div>
                  {item.gist && (
                    <div className="mt-1 text-sm text-primary-600">
                      {item.gist}
                      {item.method === 'rule' ? <span className="text-xs text-neutral-500"> · read by keywords</span> : null}
                    </div>
                  )}
                  <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded bg-neutral-50 px-2 py-1 font-sans text-sm">{item.body}</pre>
                  {item.attachments.length > 0 && (
                    <div className="mt-1 text-xs text-neutral-600">
                      Files:{' '}
                      {item.attachments
                        .map((a, i) => {
                          const d = item.documents?.find((x) => x.index === i);
                          return d?.docLabel ? `${a.fileName} (${d.docLabel})` : a.fileName;
                        })
                        .join(', ')}
                    </div>
                  )}
                  {!!item.flags?.length && (
                    <div className="mt-1 rounded bg-error-50 px-2 py-1 text-xs text-error-600">
                      {item.flags.map((f) => (
                        <div key={f}>⚠ {f}</div>
                      ))}
                      <div className="mt-0.5 text-neutral-500">Only Placement sees this: the insurer is not told.</div>
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => setConfirming(item)}>
                    Confirm…
                  </Button>
                  <Button size="sm" variant="tertiary-neutral" onClick={() => dismiss(item)}>
                    Dismiss
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </section>
      </HomeTabs>

      <Modal open={!!confirming} title="What Is This Mail?" onCancel={() => setConfirming(null)} footer={null} destroyOnHidden>
        {confirming && data && (
          <Form
            layout="vertical"
            initialValues={{
              classification: confirming.classification || undefined,
              caseCode: confirming.caseCode || (confirming.candidateRefs[0] || '').split('/')[0] || undefined,
              threadId: confirming.threadId || undefined,
            }}
            onFinish={async (v) => {
              setBusy(true);
              try {
                setData(
                  await placementService.confirmReview(confirming.id, {
                    classification: v.classification,
                    caseCode: v.caseCode,
                    threadId: v.threadId,
                    threadRef: v.threadRef,
                  }),
                );
                toast.success('Applied to the thread');
                setConfirming(null);
              } catch (e) {
                toast.error(errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            <Form.Item name="classification" label="It is" rules={[{ required: true, message: 'Choose one' }]}>
              <Select options={data.classes.map((c) => ({ value: c.code, label: c.label }))} />
            </Form.Item>
            {!confirming.caseId && (
              <Form.Item name="caseCode" label="Case" rules={[{ required: true, message: 'Name the case by its opportunity ID, like OP-2048' }]}>
                <Input placeholder="OP-2048" />
              </Form.Item>
            )}
            {confirming.threads.length > 0 ? (
              <Form.Item name="threadId" label="Insurer thread" rules={[{ required: true, message: 'Choose the thread' }]}>
                <Select options={confirming.threads.map((t) => ({ value: t.id, label: `${t.ref} · ${t.label}` }))} />
              </Form.Item>
            ) : (
              <Form.Item name="threadRef" label="Thread" rules={[{ required: true, message: 'Name the thread, like TH-02' }]}
                extra="The insurer's thread on that case, as the case page lists it">
                <Input placeholder="TH-02" />
              </Form.Item>
            )}
            <Button type="submit" loading={busy}>
              Apply
            </Button>
          </Form>
        )}
      </Modal>
    </>
  );
}
