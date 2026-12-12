import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FirebaseError } from 'firebase/app';
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, MailCheck, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button, Input } from '@/components/ui';
import { maskEmail } from '@/lib/firebase';
import { authErrorMessage, cn } from '@/lib/utils';

type Mode = 'enter' | 'setup' | 'sent';

function strengthOf(password: string) {
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return Math.min(score, 4);
}

const STRENGTH = [
  { label: 'Too short', color: '#f43f5e' },
  { label: 'Weak', color: '#f43f5e' },
  { label: 'Fair', color: '#f59e0b' },
  { label: 'Good', color: '#38bdf8' },
  { label: 'Strong', color: '#10b981' },
];

export default function Login() {
  const { enter, createPassword, sendReset, ownerEmail } = useAuth();
  const navigate = useNavigate();
  const fieldRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<Mode>('enter');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const strength = useMemo(() => strengthOf(password), [password]);

  useEffect(() => {
    fieldRef.current?.focus();
  }, [mode]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'setup') {
      if (password.length < 8) return setError('Choose at least 8 characters.');
      if (password !== confirm) return setError('The two passwords do not match.');
      setBusy(true);
      try {
        await createPassword(password);
        navigate('/', { replace: true });
      } catch (err) {
        if (err instanceof FirebaseError && err.code === 'auth/email-already-in-use') {
          setError('A password is already set for this dashboard. Just enter it.');
          setMode('enter');
          setPassword('');
          setConfirm('');
        } else {
          setError(err instanceof FirebaseError ? authErrorMessage(err.code) : 'Could not set the password.');
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!password) return setError('Enter your password.');
    setBusy(true);
    try {
      await enter(password);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof FirebaseError && err.code === 'auth/user-not-found') {
        setError('No password has been set yet. Choose one to get started.');
        setMode('setup');
      } else if (
        err instanceof FirebaseError &&
        (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential')
      ) {
        setError('Wrong password.');
        setPassword('');
      } else {
        setError(err instanceof FirebaseError ? authErrorMessage(err.code) : 'Could not sign in.');
      }
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setError('');
    setBusy(true);
    try {
      await sendReset();
      setMode('sent');
    } catch (err) {
      setError(err instanceof FirebaseError ? authErrorMessage(err.code) : 'Could not send the email.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="aurora grid min-h-screen place-items-center bg-bg px-5 py-10">
      <div className="relative z-10 w-full max-w-sm animate-fade-up">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-[linear-gradient(135deg,#7641e8,#3b82f6)] font-display text-xl font-bold text-white shadow-[0_18px_50px_-18px_rgba(118,65,232,0.95)]">
            L
          </span>
          <h1 className="mt-5 font-display text-[26px] leading-tight font-semibold tracking-tight text-ink">
            {mode === 'setup' ? (
              <>
                Set your <span className="gradient-text">password</span>
              </>
            ) : (
              <>
                Welcome back to <span className="gradient-text">LifeOS</span>
              </>
            )}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {mode === 'setup'
              ? 'This password is the only key to your dashboard. Make it a good one.'
              : mode === 'sent'
                ? 'A reset link is on its way.'
                : 'Enter your password to open your dashboard.'}
          </p>
        </div>

        {mode === 'sent' ? (
          <div className="card flex flex-col items-center p-6 text-center">
            <span className="grid size-13 place-items-center rounded-2xl bg-mint-500/15 text-mint-400">
              <MailCheck size={24} />
            </span>
            <p className="mt-4 text-sm leading-relaxed text-muted">
              We sent a reset link to{' '}
              <span className="font-semibold text-ink">{maskEmail(ownerEmail)}</span>. Open it to choose a
              new password, then come back here.
            </p>
            <Button
              variant="secondary"
              className="mt-5"
              full
              onClick={() => {
                setMode('enter');
                setPassword('');
                setError('');
              }}
            >
              Back to the password screen
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="card flex flex-col gap-4 p-6" noValidate>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-faint">
                <Lock size={16} />
              </span>
              <Input
                ref={fieldRef}
                type={show ? 'text' : 'password'}
                autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                placeholder={mode === 'setup' ? 'Choose a password' : 'Your password'}
                aria-label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 pr-11 pl-10 text-[15px]"
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-2 text-faint transition hover:text-ink"
              >
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            {mode === 'setup' ? (
              <>
                {password ? (
                  <div className="flex items-center gap-2">
                    <div className="flex flex-1 gap-1">
                      {[0, 1, 2, 3].map((i) => (
                        <span
                          key={i}
                          className="h-1 flex-1 rounded-full transition-colors duration-300"
                          style={{
                            background: i < strength ? STRENGTH[strength].color : 'var(--surface-hover)',
                          }}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-medium" style={{ color: STRENGTH[strength].color }}>
                      {STRENGTH[strength].label}
                    </span>
                  </div>
                ) : null}
                <Input
                  type={show ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Repeat the password"
                  aria-label="Repeat password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="h-12 text-[15px]"
                />
              </>
            ) : null}

            {error ? (
              <p className="rounded-xl border border-rose-bad/35 bg-rose-bad/8 px-3.5 py-2.5 text-xs text-rose-bad">
                {error}
              </p>
            ) : null}

            <Button
              type="submit"
              size="lg"
              full
              loading={busy}
              icon={mode === 'setup' ? <KeyRound size={17} /> : <ArrowRight size={17} />}
            >
              {mode === 'setup' ? 'Set password and enter' : 'Enter'}
            </Button>

            <div className={cn('flex items-center justify-center gap-2.5 pt-1 text-xs')}>
              {mode === 'enter' ? (
                <>
                  <button
                    type="button"
                    onClick={() => void reset()}
                    className="font-medium text-muted transition hover:text-brand-300"
                  >
                    Forgot your password?
                  </button>
                  <span className="text-faint">·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('setup');
                      setError('');
                      setPassword('');
                      setConfirm('');
                    }}
                    className="font-medium text-muted transition hover:text-brand-300"
                  >
                    First time here?
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMode('enter');
                    setError('');
                    setConfirm('');
                  }}
                  className="font-medium text-muted transition hover:text-brand-300"
                >
                  I already have a password
                </button>
              )}
            </div>
          </form>
        )}

        <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[11px] leading-relaxed text-faint">
          <ShieldCheck size={13} />
          Checked by Firebase Authentication, never in the browser.
        </p>
      </div>
    </div>
  );
}
