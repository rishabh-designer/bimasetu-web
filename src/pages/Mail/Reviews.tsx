import { ThunderboltOutlined } from '@ant-design/icons';
import { Alert, App, Form, Input, Modal, Select, Skeleton } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/Button';
import { Chip } from '../../components/Chips';
import EmptyState from '../../components/EmptyState';
import PageHeader from '../../components/PageHeader';
import HomeTabs from '../Home/HomeTabs';
import mailService, {
  type MailboxInfo,
  type MailReviewItem,
  type MailReviews,
} from '../../services/mail';
import { errorMessage, fmtDateTime, toTitleCase } from '../../utils/format';
import { toast } from '../../components/Toast';
import { FieldTextarea } from '../../components/FieldInput';

const BASIS: Record<string, string> = {
  conversation: 'On the client thread',
  subject_tag: 'Opportunity ID in the subject',
  candidates: 'Sender on several opportunities',
  sender: 'Matched on the sender only',
  person: 'Attached by a person',
  none: 'Not matched',
};

const KIND: Record<string, string> = {
  UNMAPPED: 'Which opportunity?',
  UNCLEAR: 'What is it?',
  OTHER: 'Other: read it',
};

const pct = (v: number | null) =>
  v === null ? '' : ` ${Math.round(v * 100)}%`;

/**
 * Mail review for Sales / RM: client replies the email parser was not 90% sure of (which opportunity, or what the
 * client is saying), and "Other" mail. Attach it to its opportunity and confirm what it is: the parser then does the
 * rest, as it would have on its own. Placement's insurer mail stays in Placement's Manual Review.
 */
/** Admins: the Namaste mailbox, which sends the mails to the Payment and Post-payment desks. */
function NamasteMailbox() {
  const [mb, setMb] = useState<MailboxInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const { message } = App.useApp();
  useEffect(() => {
    mailService
      .mailbox(true)
      .then(setMb)
      .catch(() => setMb(null));
  }, []);
  if (!mb || mb.state === 'NOT_CONFIGURED') return null;
  const connect = async () => {
    setBusy(true);
    try {
      const { url } = await mailService.connectGmail('/mail/reviews', true);
      window.location.assign(url);
    } catch (e) {
      toast.error(errorMessage(e));
      setBusy(false);
    }
  };
  const ok = mb.state === 'CONNECTED';
  return (
    <Alert
      className="mb-4"
      showIcon
      type={ok ? 'success' : 'warning'}
      message={
        ok
          ? `Namaste mailbox (${mb.email}) is connected: desk mail goes from it.`
          : `Namaste mailbox (${mb.email}) is not connected${mb.state === 'NO_SEND' ? ' with permission to send' : ''}: mail to the Payment and Post-payment desks is not sent.`
      }
      description={
        ok
          ? undefined
          : `Press Connect, then sign in to Google as ${mb.email} (not as yourself) and allow sending.${mb.error ? ` ${mb.error}` : ''}`
      }
      action={
        ok ? undefined : (
          <Button size="sm" loading={busy} onClick={connect}>
            Connect
          </Button>
        )
      }
    />
  );
}

export default function MailReviewsPage() {
  const { message } = App.useApp();
  const { user } = useAuth();
  const [scope, setScope] = useState<'mine' | 'unmapped' | 'all'>('mine');
  const [data, setData] = useState<MailReviews | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attaching, setAttaching] = useState<MailReviewItem | null>(null);
  const [confirming, setConfirming] = useState<MailReviewItem | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    mailService
      .reviews(scope)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => setError(errorMessage(e)));
  }, [scope]);
  useEffect(load, [load]);

  const save = async (fn: () => Promise<MailReviews>, ok: string) => {
    setBusy(true);
    try {
      setData(await fn());
      toast.success(ok);
      return true;
    } catch (e) {
      toast.error(errorMessage(e));
      // a failed action puts the mail back with the reason: show it
      load();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const dismiss = (item: MailReviewItem) => {
    let reason = '';
    Modal.confirm({
      closable: true,
      title: 'Dismiss this mail?',
      content: (
        <>
          <div className="mb-2 text-sm text-neutral-600">
            It stays on the mail trail; nothing is done with it.
          </div>
          <Input
            placeholder="Why (optional)"
            maxLength={200}
            onChange={(e) => (reason = e.target.value)}
          />
        </>
      ),
      okText: 'Dismiss',
      onOk: () => save(() => mailService.dismiss(item.id, reason), 'Dismissed'),
    });
  };

  return (
    <>
      <PageHeader
        title="Mail Review"
        subtitle="Client replies the email parser was not sure of: attach, confirm or dismiss"
      />
      {user?.role === 'ADMIN' && <NamasteMailbox />}
      {error && (
        <Alert type="error" showIcon message={error} className="mb-4" />
      )}
      {/* Whose mail: the page's one split, so tabs, on the right as on Home; the mails under them, unboxed */}
      <HomeTabs
        value={scope}
        onChange={(v) => setScope(v as typeof scope)}
        tabs={[
          { label: 'My opportunities', key: 'mine' },
          { label: 'Not matched', key: 'unmapped' },
          { label: 'All I can see', key: 'all' },
        ]}
      >
        <section className="flex flex-col px-3 py-6">
          {!data && !error && <Skeleton active />}
          {data && !data.items.length && (
            <EmptyState
              title="Nothing to review"
              body="Client replies the email parser is at least 90% sure of are acted on by themselves."
            />
          )}
          {data?.items.map((item) => (
            <div
              key={item.id}
              className="border-0 border-t border-solid border-neutral-100 py-3 first:border-t-0"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">
                      {item.subject || '(no subject)'}
                    </span>
                    {item.kind && (
                      <Chip tone="amber">{KIND[item.kind] || item.kind}</Chip>
                    )}
                    {item.categoryLabel && (
                      <Chip tone="neutral">
                        {item.categoryLabel}?{pct(item.confidence)}
                        {item.method === 'rule' ? ' · by keywords' : ''}
                      </Chip>
                    )}
                    {item.lineId ? (
                      <Link
                        to={`/opportunities/${item.lineId}`}
                        className="text-primary-400"
                      >
                        {item.lineCode}
                      </Link>
                    ) : (
                      <Chip>Not matched</Chip>
                    )}
                  </div>
                  <div className="text-xs text-neutral-500">
                    {item.from} · {fmtDateTime(item.at)}
                    {toTitleCase(item.accountName)
                      ? ` · ${toTitleCase(item.accountName)}`
                      : ''}
                    {item.productName ? ` · ${item.productName}` : ''}
                    {item.ownerName ? ` · ${item.ownerName}` : ''}
                    {item.basis
                      ? ` · ${BASIS[item.basis] || item.basis}${item.mappingConfidence !== null ? pct(item.mappingConfidence) : ''}`
                      : ''}
                  </div>
                  {item.reason && (
                    <div className="mt-1 text-xs text-neutral-600">
                      {item.reason}
                    </div>
                  )}
                  {item.gist && (
                    <div className="mt-1 flex items-start gap-1.5 text-sm text-primary-600">
                      <ThunderboltOutlined
                        className="mt-1 text-primary-400"
                        aria-label="Email parser"
                      />
                      <span>{item.gist}</span>
                    </div>
                  )}
                  <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded bg-neutral-50 px-2 py-1 font-sans text-sm">
                    {item.body}
                  </pre>
                  {item.attachments.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1 text-xs text-neutral-600">
                      Files:
                      {item.attachments.map((a, i) => (
                        <span
                          key={i}
                          className={a.flag ? 'text-error-600' : ''}
                          title={a.flag || undefined}
                        >
                          {a.flag ? '⚠ ' : ''}
                          {a.fileName}
                          {a.docLabel ? ` (${a.docLabel})` : ''}
                          {i < item.attachments.length - 1 ? ',' : ''}
                        </span>
                      ))}
                    </div>
                  )}
                  {item.flags.length > 0 && (
                    <div className="mt-1 rounded bg-error-50 px-2 py-1 text-xs text-error-600">
                      {item.flags.map((f) => (
                        <div key={f}>⚠ {f}</div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex gap-2">
                  {item.lineId ? (
                    <Button size="sm" onClick={() => setConfirming(item)}>
                      Confirm…
                    </Button>
                  ) : (
                    <Button size="sm" onClick={() => setAttaching(item)}>
                      Attach to opportunity…
                    </Button>
                  )}
                  {item.lineId && (
                    <Button
                      size="sm"
                      variant="secondary-neutral"
                      onClick={() => setAttaching(item)}
                    >
                      Wrong opportunity?
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="tertiary-neutral"
                    onClick={() => dismiss(item)}
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </section>
      </HomeTabs>

      <Modal
        open={!!attaching}
        title="Attach to an Opportunity"
        onCancel={() => setAttaching(null)}
        footer={null}
        destroyOnHidden
      >
        {attaching && (
          <Form
            layout="vertical"
            initialValues={{
              lineCode:
                (attaching.candidates[0] || attaching.lineCode || '').split(
                  '/',
                )[0] || undefined,
            }}
            onFinish={async (v) => {
              if (
                await save(
                  () => mailService.attach(attaching.id, v.lineCode),
                  'Attached',
                )
              )
                setAttaching(null);
            }}
          >
            {attaching.candidates.length > 1 && (
              <div className="mb-2 text-xs text-neutral-500">
                It may be one of:{' '}
                {attaching.candidates.map((c) => c.split('/')[0]).join(', ')}
              </div>
            )}
            <Form.Item
              name="lineCode"
              label="Opportunity ID"
              rules={[
                {
                  required: true,
                  message: 'Name the opportunity, like OP-2048',
                },
              ]}
              extra="Once attached, the email parser acts on it if it is sure what the client is saying; else confirm it next."
            >
              <Input placeholder="OP-2048" />
            </Form.Item>
            <Button type="submit" loading={busy}>
              Attach
            </Button>
          </Form>
        )}
      </Modal>

      <Modal
        open={!!confirming}
        title="What Is the Client Saying?"
        onCancel={() => setConfirming(null)}
        footer={null}
        destroyOnHidden
      >
        {confirming && data && (
          <Form
            layout="vertical"
            initialValues={{
              category:
                confirming.category && confirming.category !== 'OTHER'
                  ? confirming.category
                  : undefined,
              questions: (confirming.result.questions || []).join('\n'),
              quoteRef: confirming.result.selectedQuote?.quoteRef || undefined,
            }}
            onFinish={async (v) => {
              const questions = String(v.questions || '')
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean);
              const ok = await save(
                () =>
                  mailService.confirm(confirming.id, {
                    category: v.category,
                    quoteRef: v.quoteRef || undefined,
                    questions: questions.length ? questions : undefined,
                  }),
                'Done: the next step is on the opportunity',
              );
              if (ok) setConfirming(null);
            }}
          >
            <Form.Item
              name="category"
              label="It is"
              rules={[{ required: true, message: 'Choose one' }]}
            >
              <Select
                options={data.categories.map((c) => ({
                  value: c.code,
                  label: c.label,
                }))}
              />
            </Form.Item>
            <Form.Item
              noStyle
              shouldUpdate={(a, b) => a.category !== b.category}
            >
              {({ getFieldValue }) =>
                getFieldValue('category') === 'QUESTION' ? (
                  <Form.Item
                    name="questions"
                    label="The client's questions (one per line)"
                    extra="Raised as a query on the opportunity"
                  >
                    <FieldTextarea minRows={3} />
                  </Form.Item>
                ) : getFieldValue('category') === 'QUOTE_SELECTED' ? (
                  <Form.Item
                    name="quoteRef"
                    label="The quote they picked (optional)"
                    extra="Q and the quote's number as the QCR shows it. Without it, Record confirmation lets you pick."
                  >
                    <Input placeholder="Q123" />
                  </Form.Item>
                ) : null
              }
            </Form.Item>
            <Button type="submit" loading={busy}>
              Confirm
            </Button>
          </Form>
        )}
      </Modal>
    </>
  );
}
