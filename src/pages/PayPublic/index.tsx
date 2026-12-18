import { Alert, Skeleton } from 'antd';
import { useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import Button from '../../components/Button';
import { useApi } from '../../hooks/useApi';
import payService from '../../services/pay';

const SAFE_URL = /^https?:\/\//i;

/**
 * The client's payment link (Future Generali, flow route 3; no login, the token is the credential). Generali gives no
 * link to share, so this page posts BK's payment fields to Generali's payment page, as BK's website does; after
 * paying, the client comes back to BK's website. A lapsed, replaced or paid link says so.
 */
export default function PayPublicPage() {
  const token = useParams().token || '';
  const { data, loading, error } = useApi(() => payService.get(token), [token]);
  const form = useRef<HTMLFormElement>(null);
  const post =
    data &&
    data.status === 'OPEN' &&
    'postUrl' in data &&
    SAFE_URL.test(data.postUrl || '')
      ? data
      : null;
  const redirect =
    data &&
    data.status === 'OPEN' &&
    'redirect' in data &&
    SAFE_URL.test(data.redirect || '')
      ? data.redirect
      : null;

  useEffect(() => {
    if (redirect) window.location.replace(redirect);
    else if (post) form.current?.submit();
  }, [post, redirect]);

  const insurer = data?.insurerName || 'the insurer';
  return (
    <div className="min-h-screen bg-shell">
      <header className="bg-primary-400 px-5 py-3 text-neutral-0">
        <div className="mx-auto flex max-w-[620px] items-center gap-3">
          <div className="grid h-8 w-8 place-items-center rounded-md bg-neutral-0 text-sm font-bold text-primary-400">
            BK
          </div>
          <div>
            <div className="text-base font-semibold">BimaKavach</div>
            <div className="text-xs opacity-80">Policy payment</div>
          </div>
        </div>
      </header>
      <main className="mx-auto grid max-w-[620px] gap-5 px-4 py-8">
        {loading && !data && <Skeleton active paragraph={{ rows: 3 }} />}
        {error && !data && (
          <Alert
            type="error"
            showIcon
            message={
              error.status === 404
                ? 'This payment link is not valid'
                : 'Could not open the payment'
            }
            description={
              error.status === 404
                ? 'Check that you opened the full link, or ask your relationship manager to send it again.'
                : error.message
            }
          />
        )}
        {data?.status === 'PAID' && (
          <Alert
            type="success"
            showIcon
            message="This policy is paid"
            description={`The payment to ${insurer} is complete. Nothing more to pay on this link.`}
          />
        )}
        {data?.status === 'EXPIRED' && (
          <Alert
            type="warning"
            showIcon
            message="This payment link has expired"
            description="Ask your relationship manager for a new link."
          />
        )}
        {data?.status === 'CLOSED' && (
          <Alert
            type="warning"
            showIcon
            message="This payment link is no longer in use"
            description="Ask your relationship manager for the current link."
          />
        )}
        {(post || redirect) && (
          <div className="rounded-xl border border-neutral-200 bg-neutral-0 p-6 text-center">
            <div className="mb-2 text-lg font-semibold">
              Taking you to {insurer}&rsquo;s secure payment page…
            </div>
            <div className="mb-4 text-sm text-neutral-500">
              If nothing happens in a few seconds, continue below.
            </div>
            {post ? (
              <form ref={form} method="post" action={post.postUrl}>
                {Object.entries(post.fields).map(([name, value]) => (
                  <input
                    key={name}
                    type="hidden"
                    name={name}
                    value={
                      value === null || value === undefined ? '' : String(value)
                    }
                  />
                ))}
                <Button type="submit">Continue to payment</Button>
              </form>
            ) : (
              <Button onClick={() => window.location.replace(redirect!)}>
                Continue to payment
              </Button>
            )}
          </div>
        )}
        {data?.status === 'REPLACED' && (
          <Alert type="warning" showIcon message="This payment link was replaced by a newer one" description="Use the latest link your relationship manager sent you." />
        )}
        {!loading && !error && !data && (
          <Alert type="error" showIcon message="Could not open the payment" description="Ask your relationship manager to send the link again." />
        )}
        {data?.status === 'OPEN' && !post && !redirect && (
          <Alert
            type="error"
            showIcon
            message="Could not open the payment"
            description="Ask your relationship manager to send a new link."
          />
        )}
      </main>
    </div>
  );
}
