import { App } from 'antd';
import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { toast } from '../../components/Toast';

/**
 * After Connect Gmail, Google sends the browser back (through BimaSetu's API) to the page it started from, with
 * ?gmail=connected|error. Placement's page says how it went itself; anywhere else this does. Returns the same page
 * without those parameters, or null when this is not such a return.
 */
export function mailGmailReturn(): string | null {
  const params = new URLSearchParams(window.location.search);
  if (!params.get('gmail') || window.location.pathname.startsWith('/placement'))
    return null;
  ['gmail', 'canSend', 'reason'].forEach((k) => params.delete(k));
  const rest = params.toString();
  return `${window.location.pathname}${rest ? `?${rest}` : ''}`;
}

function note(
  gmail: string | null,
  canSend: string | null,
  reason: string | null,
): { ok: boolean; text: string } {
  if (gmail === 'connected') {
    return canSend === 'false'
      ? {
          ok: false,
          text: 'Gmail connected, but without permission to send. Connect it again and allow sending email.',
        }
      : {
          ok: true,
          text: 'Gmail connected: mail to your clients now goes from your Gmail, and their replies are read.',
        };
  }
  const why: Record<string, string> = {
    CANCELLED:
      "Gmail was not connected: the request was cancelled on Google's screen.",
    MAILBOX_MISMATCH:
      'That was a different Gmail. Choose the address you sign in to BimaSetu with.',
    EXPIRED: 'The Connect Gmail link expired. Press Connect Gmail again.',
    GRANT_REJECTED:
      'Google refused the connection. Try again, or ask your Workspace admin.',
  };
  return {
    ok: false,
    text:
      why[reason || ''] || 'Gmail could not be connected. Try again shortly.',
  };
}

export default function GmailReturn({ to }: { to: string }) {
  const { message } = App.useApp();
  const params = new URLSearchParams(window.location.search);
  const n = note(
    params.get('gmail'),
    params.get('canSend'),
    params.get('reason'),
  );
  useEffect(() => {
    if (n.ok) toast.success(n.text, 6000);
    else toast.error(n.text, 8000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <Navigate to={to} replace />;
}
