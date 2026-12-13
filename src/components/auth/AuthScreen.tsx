import { useEffect, useState, FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronLeftIcon,
  MailIcon,
  LockIcon,
  UserIcon,
  Loader2Icon,
  ShieldCheckIcon
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { sanitizeName, sanitizeEmail, isValidEmail } from '../../utils/sanitize';

interface AuthScreenProps {
  onSuccess: () => void;
  onBack: () => void;
  initialMode?: 'signin' | 'signup';
}

const HERO_IMAGE_URL = "/2db10ed4-907b-405f-a887-1dfb58489242.jpg";

export function AuthScreen({ onSuccess, onBack, initialMode = 'signin' }: AuthScreenProps) {
  const { signIn, signUp, resendConfirmation, requestPasswordReset, updatePassword, recoveryMode } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot' | 'reset'>(recoveryMode ? 'reset' : initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (recoveryMode) setMode('reset');
  }, [recoveryMode]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanEmail = sanitizeEmail(email);
    if (mode !== 'reset' && !isValidEmail(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'forgot') {
        await requestPasswordReset(cleanEmail);
        setNotice('If an account exists for that email, we’ve sent a password reset link.');
        return;
      }
      if (mode === 'reset') {
        await updatePassword(password);
        onSuccess();
        return;
      }
      if (mode === 'signup') {
        if (!acceptedPolicies) {
          setError('Please agree to the Terms and Conditions and Privacy Policy to create an account.');
          return;
        }
        const cleanName = sanitizeName(name, 60);
        if (!cleanName) {
          setError('Please enter your name.');
          return;
        }
        const { needsConfirmation } = await signUp(cleanEmail, password, cleanName);
        if (needsConfirmation) {
          setPendingConfirmationEmail(cleanEmail);
          setNotice(`We sent a confirmation link to ${cleanEmail}. Confirm it, then sign in.`);
          setMode('signin');
          setPassword('');
          return;
        }
      } else {
        try {
          await signIn(cleanEmail, password);
        } catch (signInError) {
          if (signInError instanceof Error && signInError.message.includes('confirm your email')) {
            setPendingConfirmationEmail(cleanEmail);
          }
          throw signInError;
        }
      }
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const toggleMode = () => {
    setMode((m) => (m === 'signin' ? 'signup' : 'signin'));
    setAcceptedPolicies(false);
    setError(null);
    setNotice(null);
  };

  const resendConfirmationEmail = async () => {
    if (!pendingConfirmationEmail) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await resendConfirmation(pendingConfirmationEmail);
      setNotice(`A new confirmation link was sent to ${pendingConfirmationEmail}.`);
    } catch (resendError) {
      setError(resendError instanceof Error ? resendError.message : 'Could not resend the confirmation email.');
    } finally {
      setBusy(false);
    }
  };

  const showPassword = mode === 'signin' || mode === 'signup' || mode === 'reset';
  const title = mode === 'signup'
    ? 'Create your account'
    : mode === 'forgot'
      ? 'Reset your password'
      : mode === 'reset'
        ? 'Choose a new password'
        : 'Welcome back';

  return (
    <div className="relative w-full min-h-[100dvh] overflow-hidden bg-ink-950">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <img src={HERO_IMAGE_URL} alt="" className="h-full w-full scale-110 object-cover blur-2xl" />
        <div className="absolute inset-0 bg-ink-950/50" />
        <div className="absolute -top-10 -right-16 h-72 w-72 rounded-full bg-ember-500/25 blur-[100px]" />
        <div className="absolute bottom-0 -left-16 h-72 w-72 rounded-full bg-sky-500/15 blur-[100px]" />
      </div>

      <button
        onClick={onBack}
        aria-label="Back"
        className="hit-slop glass-inset absolute left-5 top-[max(1.5rem,env(safe-area-inset-top))] z-20 flex h-9 w-9 items-center justify-center rounded-full text-white transition-opacity hover:opacity-70 active:scale-95">
        <ChevronLeftIcon className="h-5 w-5" />
      </button>

      <div className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-center px-5 py-10 sm:px-6 md:max-w-lg lg:max-w-xl">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: 'easeOut' }}>
          <div className="mb-8 flex w-full flex-col items-center text-center">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05, duration: 0.5, ease: 'easeOut' }}
              role="img"
              aria-label="Kade"
              className="flex items-center justify-center gap-0.5">
              <img src="/icons/icon-512.png" alt="" className="h-7 w-7 object-contain" />
              <span aria-hidden="true" className="font-sans text-2xl font-bold leading-none tracking-tight text-white">
                ade
              </span>
            </motion.div>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15, duration: 0.5, ease: 'easeOut' }}
              className="mt-2 text-sm text-neutral-300">
              {title}
            </motion.p>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25, duration: 0.5, ease: 'easeOut' }}
              className="mt-1.5 text-sm text-neutral-400">
              {mode === 'signup'
                ? 'Sign up to sync your focus data across devices.'
                : mode === 'forgot'
                  ? 'We’ll email you a secure password reset link.'
                  : mode === 'reset'
                    ? 'Choose a new password for your account.'
                    : 'Sign in to access your focus space.'}
            </motion.p>
          </div>

          <div className="glass-strong mt-6 rounded-3xl p-5">
            {mode !== 'forgot' && mode !== 'reset' && (
              <div className="glass-inset flex rounded-full p-1">
                {(['signin', 'signup'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMode(m);
                      setAcceptedPolicies(false);
                      setError(null);
                      setNotice(null);
                    }}
                    aria-pressed={mode === m}
                    className={`flex-1 rounded-full py-3 text-sm font-semibold transition-all active:scale-95 ${
                      mode === m ? 'bg-white text-ink-950' : 'text-neutral-300'
                    }`}>
                    {m === 'signin' ? 'Sign in' : 'Sign up'}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 px-5 pb-5 pt-5">
              {mode === 'signup' && (
                <motion.label
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                  className="block">
                  <span className="mb-1.5 block text-xs font-medium text-neutral-400">Name</span>
                  <div className="group glass-inset flex items-center gap-2.5 rounded-2xl px-3.5 py-3 transition-colors focus-within:bg-white/5">
                    <UserIcon className="h-4 w-4 text-neutral-500 transition-colors group-focus-within:text-ember-400" />
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      maxLength={60}
                      autoComplete="name"
                      placeholder="e.g. Alex Rivera"
                      className="w-full bg-transparent text-sm text-white placeholder:text-neutral-600 focus:outline-none"
                    />
                  </div>
                </motion.label>
              )}

              {mode !== 'reset' && <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-neutral-400">Email</span>
                <div className="glass-inset flex items-center gap-2.5 rounded-2xl px-3.5 py-3">
                  <MailIcon className="h-4 w-4 text-neutral-500" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    maxLength={254}
                    autoComplete="email"
                    placeholder="you@school.edu"
                    className="w-full bg-transparent text-base text-white placeholder:text-neutral-600 focus:outline-none"
                  />
                </div>
              </label>}

              {showPassword && (
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-neutral-400">
                    {mode === 'reset' ? 'New password' : 'Password'}
                  </span>
                  <div className="glass-inset flex items-center gap-2.5 rounded-2xl px-3.5 py-3">
                    <LockIcon className="h-4 w-4 text-neutral-500" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={mode === 'signin' ? 1 : 12}
                      maxLength={72}
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      placeholder={mode === 'signin' ? 'Your password' : '12+ characters'}
                      className="w-full bg-transparent text-sm text-white placeholder:text-neutral-600 focus:outline-none"
                    />
                  </div>
                </label>
              )}

              {mode === 'signup' && (
                <label className="flex items-start gap-2.5 text-xs leading-5 text-neutral-400">
                  <input
                    type="checkbox"
                    checked={acceptedPolicies}
                    onChange={(e) => setAcceptedPolicies(e.target.checked)}
                    required
                    className="mt-1 h-4 w-4 shrink-0 accent-ember-500"
                  />
                  <span>
                    I agree to the{' '}
                    <a
                      href="https://kadestudy.cc/terms"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-ember-400 underline underline-offset-2 hover:text-ember-300">
                      Terms and Conditions
                    </a>{' '}
                    and{' '}
                    <a
                      href="https://kadestudy.cc/privacy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-ember-400 underline underline-offset-2 hover:text-ember-300">
                      Privacy Policy
                    </a>.
                  </span>
                </label>
              )}

              {error && (
                <motion.p
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl bg-red-500/10 px-3.5 py-2.5 text-xs leading-5 text-red-400">
                  {error}
                </motion.p>
              )}
              {notice && (
                <motion.p
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl bg-emerald-500/10 px-3.5 py-2.5 text-xs leading-5 text-emerald-400">
                  {notice}
                </motion.p>
              )}
              {pendingConfirmationEmail && (
                <button
                  type="button"
                  onClick={() => void resendConfirmationEmail()}
                  disabled={busy}
                  className="w-full rounded-xl border border-white/10 px-3.5 py-2.5 text-xs font-semibold text-neutral-300 transition-colors hover:border-white/20 hover:text-white disabled:opacity-60">
                  Resend confirmation email
                </button>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-full bg-gradient-to-r from-ember-500 via-ember-600 to-orange-600 py-4 text-[15px] font-bold text-white transition-transform active:scale-[0.995] disabled:opacity-60">
                {busy ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2Icon className="h-4 w-4 animate-spin" />
                    Please wait
                  </span>
                ) : mode === 'signin' ? (
                  'Sign in'
                ) : mode === 'signup' ? (
                  'Create account'
                ) : mode === 'forgot' ? (
                  'Send reset link'
                ) : (
                  'Update password'
                )}
              </button>
              {mode !== 'forgot' && mode !== 'reset' && (
                <div className="flex items-center justify-center gap-2 text-xs text-neutral-500">
                  <ShieldCheckIcon className="h-3.5 w-3.5" />
                  <span>Your data stays private & encrypted</span>
                </div>
              )}
            </form>
          </div>

          {mode === 'signin' && (
            <button
              type="button"
              onClick={() => { setMode('forgot'); setError(null); setNotice(null); }}
              className="hit-slop mt-3 block w-full py-2 text-center text-sm font-semibold text-ember-400 transition-colors hover:text-ember-300">
              Forgot password?
            </button>
          )}
          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => { setMode('signin'); setError(null); setNotice(null); }}
              className="hit-slop mt-3 block w-full py-2 text-center text-sm font-semibold text-ember-400 transition-colors hover:text-ember-300">
              Back to sign in
            </button>
          )}
          {(mode === 'signin' || mode === 'signup') && (
            <p className="mt-5 text-center text-sm text-neutral-500">
              {mode === 'signin' ? 'New to Kade?' : 'Already have an account?'}{' '}
              <button type="button" onClick={toggleMode} className="hit-slop px-2 py-2 font-semibold text-ember-400 transition-colors hover:text-ember-300 active:text-white">
                {mode === 'signin' ? 'Create one' : 'Sign in'}
              </button>
            </p>
          )}

        </motion.div>
      </div>
    </div>
  );
}