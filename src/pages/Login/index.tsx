import { useRef, useState, type FormEvent } from 'react';
import Button from '../../components/Button';
import { TextField } from '../../components/TextField';
import { DEV_ACCOUNTS, DEV_PASSWORD } from './devAccounts';
import Netrabot, { type NetrabotState } from './Netrabot';
import { recallUser, useLogin } from './operations';
import { toast } from '../../components/Toast';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function IkkatDivider() {
  return <div role="separator" aria-hidden className="ikkat-line" style={{ margin: '12px 0' }} />;
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g clipPath="url(#gclip)">
        <path d="M9 3.5625C10.3275 3.5625 11.5162 4.02 12.4537 4.9125L15.0225 2.34375C13.4625 0.8925 11.4263 0 9 0C5.4825 0 2.44125 2.0175 0.96 4.9575L3.9525 7.27875C4.66125 5.145 6.6525 3.5625 9 3.5625Z" fill="#EA4335"/>
        <path d="M17.64 9.20453C17.64 8.56637 17.5827 7.95274 17.4764 7.36364H9V10.845H13.8436C13.635 11.97 12.9927 12.9232 12.0395 13.5614L14.9564 15.8196C16.6582 14.2527 17.64 11.9455 17.64 9.20453Z" fill="#4285F4"/>
        <path d="M3.96409 10.7118C3.78409 10.1618 3.68182 9.57455 3.68182 8.97273C3.68182 8.37091 3.78409 7.78364 3.96409 7.23364L0.971591 4.91273C0.352727 6.14182 0 7.51636 0 8.97273C0 10.429 0.352727 11.8036 0.971591 13.0327L3.96409 10.7118Z" fill="#FBBC05"/>
        <path d="M9 18C11.43 18 13.4673 17.1941 14.9564 15.8195L12.0395 13.5614C11.2323 14.1014 10.2109 14.4375 9 14.4375C6.6525 14.4375 4.66125 12.855 3.9525 10.7213L0.96 13.0427C2.44125 15.9827 5.4825 18 9 18Z" fill="#34A853"/>
      </g>
      <defs>
        <clipPath id="gclip"><rect width="18" height="18" fill="white"/></clipPath>
      </defs>
    </svg>
  );
}

export default function LoginPage() {
  const { onFinish, loading, error, clearError } = useLogin();
  const [known] = useState(recallUser);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailLeft, setEmailLeft] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const passwordWrapperRef = useRef<HTMLDivElement>(null);
  const [hoverGoogle, setHoverGoogle] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [autofilled, setAutofilled] = useState({ email: false, password: false });

  const typedEmail = email.trim();
  const emailOk = EMAIL.test(typedEmail);
  const emailError = emailLeft && typedEmail.length > 0 && !emailOk;
  const isKnown = !!(known && known.email === typedEmail.toLowerCase());
  const ready =
    (emailOk || autofilled.email) &&
    (password.length > 0 || autofilled.password);

  const [devPick, setDevPick] = useState(-1);
  const fillNextDevAccount = () => {
    const i = (devPick + 1) % DEV_ACCOUNTS.length;
    const account = DEV_ACCOUNTS[i];
    setDevPick(i);
    setEmail(account.email);
    setPassword(account.password || DEV_PASSWORD);
    setEmailLeft(false);
    clearError();
    toast.info(`${account.name} - ${account.role} (${i + 1} of ${DEV_ACCOUNTS.length})`);
  };

  const edit = (set: (v: string) => void) => (v: string) => {
    set(v);
    if (error) clearError();
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const values = {
      email: String(form.get('email') ?? '').trim(),
      password: String(form.get('password') ?? ''),
    };
    if (EMAIL.test(values.email) && values.password) {
      setSubmitted(true);
      onFinish(values);
    } else {
      setEmailLeft(true);
    }
  };

  const handlePasswordWrapperClick = () => {
    // Check input type after the TextField's eye-toggle handler has run.
    setTimeout(() => {
      const input = passwordWrapperRef.current?.querySelector('input') as HTMLInputElement | null;
      if (input) setPasswordVisible(input.type === 'text');
    }, 0);
  };

  const netrabotState = (): NetrabotState => {
    if (submitted) return 'celebrate';
    if (passwordFocused) return passwordVisible ? 'peek' : 'asleep';
    if (hoverGoogle) return 'googleHover';
    if (emailFocused) return 'curious';
    if (emailLeft && typedEmail.length > 0) {
      if (emailOk && isKnown) return 'happy';
      if (!emailOk) return 'confused';
    }
    return 'idle';
  };

  return (
    <main className="flex h-screen overflow-hidden bg-white p-3">
      {/* Left panel — gradient with Netrabot */}
      <div
        className="relative flex flex-1 flex-col items-center justify-center rounded-2xl"
        style={{ background: 'linear-gradient(to bottom, #ffffff, #eeebff)' }}
      >
        <Netrabot state={netrabotState()} />
      </div>

      {/* Right panel — login card */}
      <div className="flex flex-1 items-center justify-center">
        <section
          aria-labelledby="login-title"
          className="w-[400px] rounded-2xl border border-solid border-neutral-200 bg-white p-5"
        >
          {/* Title — clicking it in dev fills the next test account */}
          <div className="mb-1">
            {DEV_ACCOUNTS.length > 0 ? (
              <button
                type="button"
                onClick={fillNextDevAccount}
                title="Local dev: fill the next test account"
                className="focus-ring cursor-pointer rounded-md"
              >
                <span
                  id="login-title"
                  className="text-[32px] font-medium leading-none"
                  style={{ color: '#ff7700' }}
                >
                  Setu™
                </span>
              </button>
            ) : (
              <span
                id="login-title"
                className="text-[32px] font-medium leading-none"
                style={{ color: '#ff7700' }}
              >
                Setu™
              </span>
            )}
          </div>
          <p className="text-sm font-medium text-side-muted">
            Welcome to the future of Customer Relationship Management.
          </p>

          <IkkatDivider />

          <form noValidate onSubmit={submit} className="flex flex-col [&_label]:text-xs [&_label]:py-2">
            {/* Email wrapper — track focus via capture so TextField's internal focus events bubble */}
            <div
              onFocusCapture={() => setEmailFocused(true)}
              onBlurCapture={() => setEmailFocused(false)}
            >
              <TextField
                label="Email Address"
                required
                type="email"
                name="email"
                autoComplete="username"
                placeholder="Enter Email Address"
                value={email}
                onChange={edit(setEmail)}
                onBlur={() => setEmailLeft(true)}
                onAutofillChange={(on) =>
                  setAutofilled((a) => ({ ...a, email: on }))
                }
                status={emailError ? 'error' : emailOk ? 'valid' : 'idle'}
                message={emailError ? 'Enter a valid email address' : undefined}
                hint="Use the work email your Setu account was set up with"
              />
            </div>

            {/* Password wrapper */}
            <div
              ref={passwordWrapperRef}
              onFocusCapture={() => setPasswordFocused(true)}
              onBlurCapture={() => {
                setPasswordFocused(false);
                setPasswordVisible(false);
              }}
              onMouseDownCapture={(e) => {
                // Keep input focused when clicking the eye-toggle button (a non-focusable button
                // would normally steal the blur, resetting password state before the click fires).
                if ((e.target as HTMLElement).closest('button')) e.preventDefault();
              }}
              onClick={handlePasswordWrapperClick}
            >
              <TextField
                label="Password"
                required
                type="password"
                name="password"
                autoComplete="current-password"
                placeholder="Enter Password"
                value={password}
                onChange={edit(setPassword)}
                onAutofillChange={(on) =>
                  setAutofilled((a) => ({ ...a, password: on }))
                }
                status={error ? 'error' : password ? 'valid' : 'idle'}
                message={error ?? undefined}
                hint="Forgot it? Ask your admin for a password reset link"
              />
            </div>

            <div className="pt-3">
              <Button
                type="submit"
                variant="fill"
                size="2xl"
                loading={loading}
                disabled={!ready}
                className="focus-ring w-full"
              >
                Sign in
              </Button>
            </div>
          </form>

          {/* OR divider */}
          <div className="flex items-center gap-3 py-4">
            <div className="h-px flex-1 bg-neutral-200" />
            <span className="text-xs font-medium text-side-muted">OR</span>
            <div className="h-px flex-1 bg-neutral-200" />
          </div>

          {/* Sign in with Google — UI only, not wired */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled
              onMouseEnter={() => setHoverGoogle(true)}
              onMouseLeave={() => setHoverGoogle(false)}
              className="focus-ring flex w-full cursor-not-allowed items-center justify-center gap-3 rounded-2xl border border-solid border-neutral-200 bg-white px-7 py-4 opacity-50"
            >
              <GoogleIcon />
              <span className="text-base font-semibold text-side-ink">
                Sign in with Google
              </span>
            </button>
            <p className="text-center text-xs text-side-muted">
              Also connects your Gmail, so you don't have to connect it later.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
