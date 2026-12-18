/**
 * Sign in, laid out like BimaEndorse's login (Figma 900:95161): a white card on the brand-violet
 * panel. Login stays grey until both fields can go; a wrong email or password turns the password
 * red with the reason beneath. Typing the email of whoever last signed in on this device shows
 * them in the header chip.
 */
import { useState, type FormEvent } from 'react';
import Button from '../../components/Button';
import { PersonChip } from '../../components/PersonChip';
import { TextField } from '../../components/TextField';
import { DEV_ACCOUNTS, DEV_PASSWORD } from './devAccounts';
import { recallUser, useLogin } from './operations';
import { toast } from '../../components/Toast';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginPage() {
  const { onFinish, loading, error, clearError } = useLogin();
  const [known] = useState(recallUser);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // the email's error waits until the person has left the field once
  const [emailLeft, setEmailLeft] = useState(false);
  // filled in by the browser: Chrome shows the text but holds the password back until a click
  const [autofilled, setAutofilled] = useState({
    email: false,
    password: false,
  });

  const typedEmail = email.trim();
  const emailOk = EMAIL.test(typedEmail);
  const emailError = emailLeft && typedEmail.length > 0 && !emailOk;
  const ready =
    (emailOk || autofilled.email) &&
    (password.length > 0 || autofilled.password);
  const recognised =
    known && known.email === typedEmail.toLowerCase() ? known : null;

  // local dev: clicking the heading fills the next test account (see devAccounts.ts)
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

  // editing either field clears a wrong-password error
  const edit = (set: (v: string) => void) => (v: string) => {
    set(v);
    if (error) clearError();
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // read the inputs themselves: an autofilled password reaches them before it reaches state
    const form = new FormData(e.currentTarget);
    const values = {
      email: String(form.get('email') ?? '').trim(),
      password: String(form.get('password') ?? ''),
    };
    if (EMAIL.test(values.email) && values.password) onFinish(values);
    // an autofilled email can enable Login without being valid: show why nothing happened
    else setEmailLeft(true);
  };

  return (
    <main className="flex min-h-screen bg-side-canvas p-4 sm:px-8 sm:py-7">
      <div className="flex flex-1 items-center justify-center overflow-hidden rounded-3xl bg-side-cta p-4">
        {/* 700px wide, as drawn */}
        <section
          aria-labelledby="login-title"
          className="w-full max-w-[43.75rem] rounded-xl border border-side-card bg-neutral-0 p-6"
        >
          <header className="flex items-center justify-between gap-3">
            <h1
              id="login-title"
              className="text-d-md-sb leading-9 text-side-cta"
            >
              {DEV_ACCOUNTS.length > 0 ? (
                <button
                  type="button"
                  onClick={fillNextDevAccount}
                  title="Local dev: fill the next test account"
                  className="focus-ring cursor-pointer rounded-md"
                >
                  Log in
                </button>
              ) : (
                'Log in'
              )}
            </h1>
            {recognised && <PersonChip name={recognised.name} />}
          </header>
          <p className="pt-4 text-xl text-side-muted">Welcome to Setu™</p>
          <form noValidate onSubmit={submit} className="flex flex-col pt-4">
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
            <div className="pt-2">
              <Button
                type="submit"
                variant="fill"
                size="2xl"
                loading={loading}
                disabled={!ready}
                className="focus-ring w-full"
              >
                Login
              </Button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
