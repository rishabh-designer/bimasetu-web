import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { errorMessage } from '../../utils/format';
import type { ApiError } from '../../utils/getRestClient';
import { toast } from '../../components/Toast';

export const homePath = (home?: string) =>
  home === 'admin'
    ? '/admin'
    : home === 'team'
      ? '/team'
      : home === 'abm' || home === 'abm-team'
        ? // QA 24: an ABM working post-sales lands on its post-sales home
          localStorage.getItem('workMode') === 'POST'
          ? '/home'
          : '/abm'
        : home === 'payment-desk'
          ? '/payment-desk'
          : home === 'post-payment-desk'
            ? '/post-payment-desk'
            : home === 'placement'
              ? '/placement'
              : '/home';

/** Whoever last signed in on this device: the login shows them in its header once their email is typed. */
export interface KnownUser {
  email: string;
  name: string;
}

const KNOWN_USER_KEY = 'bimasetu-known-user';

export function recallUser(): KnownUser | null {
  try {
    const u = JSON.parse(localStorage.getItem(KNOWN_USER_KEY) || 'null');
    return typeof u?.email === 'string' && typeof u?.name === 'string'
      ? u
      : null;
  } catch {
    return null;
  }
}

function rememberUser(u: KnownUser) {
  try {
    localStorage.setItem(
      KNOWN_USER_KEY,
      JSON.stringify({ email: u.email.toLowerCase(), name: u.name }),
    );
  } catch {
    // storage blocked or full: the login just won't recognise them next time
  }
}

export function useLogin() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  /** the email and password didn't match: the page shows this under the password */
  const [error, setError] = useState<string | null>(null);

  const onFinish = async (values: { email: string; password: string }) => {
    setLoading(true);
    setError(null);
    try {
      const user = await login(values.email, values.password);
      rememberUser({ email: values.email, name: user.name });
      navigate(homePath(user.home), { replace: true });
    } catch (e) {
      const { status, code } = (e ?? {}) as Partial<ApiError>;
      // anything else (no connection, a server fault) isn't the password's doing: say it in a toast
      if (code === 'BAD_CREDENTIALS' || status === 401)
        setError(errorMessage(e));
      else toast.error(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };
  const clearError = useCallback(() => setError(null), []);
  return { onFinish, loading, error, clearError };
}
