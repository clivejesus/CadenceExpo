import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { AuthScreen } from '../components/auth/AuthScreen';
import { OnboardingDots } from '../components/onboarding/OnboardingDots';
import { TimerVisual } from '../components/onboarding/TimerVisual';
import { BlockVisual } from '../components/onboarding/BlockVisual';
import { InsightsVisual } from '../components/onboarding/InsightsVisual';
import { PlannerVisual } from '../components/onboarding/PlannerVisual';
import { Paywall } from '../components/onboarding/Paywall';
import { Avatar } from '../components/profile/Avatar';
import { avatarPresets, presetAvatarValue } from '../data/avatars';
import { updateProfile as persistProfile } from '../db/repo';
import { scheduleSync } from '../db/sync';
import { hasChosenAvatar, markAppTourPending, markAvatarChosen } from '../utils/onboarding';
import { sanitizeName, sanitizeText } from '../utils/sanitize';
import { trackAnalyticsEvent } from '../lib/analytics';

const HERO_IMAGE_URL = "/2db10ed4-907b-405f-a887-1dfb58489242.jpg";
const HERO_BLUR_URL = "/hero-blur.jpg";

const features = [
  {
    key: 'timer',
    Visual: TimerVisual,
    title: 'Find your flow',
    subtitle: 'Time blocks built for deep work—so you stay sharp without burning out.'
  },
  {
    key: 'block',
    Visual: BlockVisual,
    title: 'Protect your focus',
    subtitle: 'Automatically guard your attention the moment deep work begins.'
  },
  {
    key: 'insights',
    Visual: InsightsVisual,
    title: 'Level up over time',
    subtitle: 'Discover when you focus best and build habits that actually stick.'
  },
  {
    key: 'planner',
    Visual: PlannerVisual,
    title: 'Stay ahead with ease',
    subtitle: 'Turn your workload into doable focus blocks—no more deadline panic.'
  }
];

export function OnboardingFlow() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState(() => {
    if (searchParams.get('paywall')) return 6;
    return location.pathname === '/signup' ? 5 : 0;
  }); // 0 splash, 1-4 features, 5 auth, 6 optional paywall, 7 avatar selection
  const [displayName, setDisplayName] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState<string | null>(null);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const navigate = useNavigate();
  const { user } = useAuth();
  const returnTo = searchParams.get('returnTo') ?? '';
  const destination = /^\/app\/shared\/[a-f0-9]{32}$/.test(returnTo) ? returnTo : '/app/home';

  useEffect(() => {
    if (user && !searchParams.get('paywall')) {
      if (hasChosenAvatar(user.id)) {
        navigate(destination, { replace: true });
      } else {
        setDisplayName((current) => current || user.name);
        setStep(7);
      }
    }
  }, [user, navigate, searchParams, destination]);

  const enterApp = () => {
    if (!user) {
      setStep(5);
      return;
    }
    if (hasChosenAvatar(user.id)) {
      navigate(destination, { replace: true });
      return;
    }
    setStep(7);
  };

  const finishAvatarChoice = async () => {
    const name = sanitizeName(displayName, 60);
    if (!user || !selectedAvatar || !name || avatarSaving) return;
    setAvatarSaving(true);
    setAvatarError('');
    try {
      await persistProfile({ name, avatarUrl: selectedAvatar });
      trackAnalyticsEvent('onboarding_completed');
      scheduleSync();
      markAppTourPending(user.id);
      markAvatarChosen(user.id);
      navigate(destination, { replace: true });
    } catch (error) {
      console.error('[onboarding] failed to save avatar choice:', error);
      setAvatarError('Could not save your avatar. Please try again.');
    } finally {
      setAvatarSaving(false);
    }
  };
  const next = () => setStep((s) => Math.min(s + 1, 5));

  if (step === 0) {
    return (
      <div className="relative flex min-h-[100dvh] w-full flex-col justify-end overflow-x-hidden overflow-y-auto bg-ink-950 md:flex-row md:justify-start">
        <div className="absolute inset-0 md:relative md:inset-auto md:h-[100dvh] md:w-[54%] md:flex-shrink-0">
        <motion.img
          initial={{ scale: 1.02, opacity: 0.9 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
          src={HERO_IMAGE_URL}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-[center_45%]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/35 to-ink-950/10 md:bg-gradient-to-r md:from-transparent md:via-transparent md:to-ink-950/50" />
        </div>
        <div className="pointer-events-none absolute -right-32 top-1/4 hidden h-96 w-96 rounded-full bg-ember-500/10 blur-[120px] md:block" />
        <div className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-md flex-col items-center justify-end px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-[max(1.5rem,env(safe-area-inset-top))] text-center sm:px-6 md:mx-0 md:max-w-none md:flex-1 md:items-start md:justify-center md:px-12 md:py-12 md:text-left lg:px-20">
          <div className="w-full md:max-w-lg">
          <p className="mb-5 text-[10px] font-semibold uppercase tracking-[0.24em] text-ember-300/90 md:mb-7">
            A calmer way to focus
          </p>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.5, ease: 'easeOut' }}
            role="img"
            aria-label="Kade"
            className="flex items-center justify-start md:justify-start">
            <img
              src="/icons/icon-512.png"
              alt=""
              aria-hidden="true"
              className="h-14 w-14 object-contain sm:h-16 sm:w-16 md:h-[72px] md:w-[72px]"
            />
            <span aria-hidden="true" className="-ml-1 font-display text-5xl italic leading-none tracking-tight text-white sm:text-6xl md:text-7xl">
              ade
            </span>
          </motion.div>
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.5, ease: 'easeOut' }}
            className="mt-3 text-sm text-neutral-300 sm:text-base md:mt-4 md:text-lg">
            Turn study plans into focused sessions.
          </motion.p>
          <motion.button
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.5, ease: 'easeOut' }}
            onClick={next}
            className="mt-8 w-full rounded-full border border-white/80 bg-white py-4 text-[15px] font-semibold text-ink-950 shadow-[0_12px_36px_rgba(0,0,0,0.28)] transition-[transform,background-color,box-shadow] duration-150 ease-out hover:bg-neutral-100 active:scale-[0.98] sm:mt-10 md:max-w-sm">
            Get Started
          </motion.button>
          <p className="mt-4 text-xs text-neutral-400/90 md:mt-5">
            Small steps. Steadier focus.
          </p>
          </div>
        </div>
      </div>
    );
  }

  if (step >= 1 && step <= 4) {
    const idx = step - 1;
    const { Visual, title, subtitle } = features[idx];
    return (
      <div className="relative w-full min-h-[100dvh] flex flex-col overflow-x-hidden overflow-y-auto bg-ink-950 px-5 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6">
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <motion.img
            initial={{ scale: 1.12 }}
            animate={{ scale: 1.1 }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
            src={HERO_BLUR_URL}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-ink-950/45" />
          <div className="absolute -top-10 -right-16 h-72 w-72 rounded-full bg-ember-500/25 blur-[100px]" />
          <div className="absolute bottom-0 -left-16 h-72 w-72 rounded-full bg-sky-500/15 blur-[100px]" />
        </div>
        <div className="mx-auto flex w-full max-w-md items-center justify-end md:max-w-5xl">
          <button
            onClick={() => setStep(5)}
            className="hit-slop px-3 py-1 text-sm text-neutral-500 transition-colors hover:text-neutral-300 active:text-white">
            Skip
          </button>
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 12, scale: 0.995 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.995 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
            className="mx-auto flex flex-1 w-full max-w-md flex-col items-center justify-center text-center md:max-w-5xl md:flex-row md:gap-12 md:text-left">
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.08, duration: 0.32, ease: 'easeOut' }}
              className="md:flex-1 md:scale-110">
              <Visual />
            </motion.div>
            <div className="md:flex-1">
              <p className="mt-8 font-display text-2xl text-white tracking-tight md:mt-0 md:text-4xl">{title}</p>
              <p className="mt-2.5 max-w-[280px] text-sm leading-6 text-neutral-400 md:max-w-md md:text-base md:leading-7">{subtitle}</p>
            </div>
          </motion.div>
        </AnimatePresence>
        <div className="mx-auto mb-6 w-full max-w-md md:max-w-5xl">
          <OnboardingDots total={4} current={idx} />
        </div>
        <div className="mx-auto w-full max-w-md md:max-w-5xl">
          <button
            onClick={next}
            className="w-full rounded-full bg-white py-4 text-[15px] font-semibold text-ink-950 transition-transform active:scale-[0.995]">
            Continue
          </button>
        </div>
      </div>
    );
  }

  if (step === 5) {
    return (
      <AuthScreen
        onSuccess={() => setStep(7)}
        onBack={() => location.pathname === '/signup' ? navigate('/', { replace: true }) : setStep(4)}
        initialMode={location.pathname === '/signup' ? 'signup' : 'signin'}
      />
    );
  }

  if (step === 6) {
    if (!user) {
      return <AuthScreen onSuccess={() => setStep(6)} onBack={() => setStep(0)} />;
    }
    return <Paywall onStart={enterApp} onClose={enterApp} />;
  }

  if (step === 7) {
    return (
      <div className="scroll-contain flex min-h-[100dvh] w-full flex-col items-center justify-start overflow-y-auto bg-ink-950 px-5 py-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="w-full max-w-md">
          <div className="mb-7 text-center">
            <p className="font-display text-3xl tracking-tight text-white">Make it yours</p>
            <p className="mt-2 text-sm text-neutral-400">Add your name and choose an avatar to get started.</p>
          </div>
          <div className="glass rounded-3xl p-4 sm:p-5">
            <label htmlFor="onboarding-name" className="mb-2 block text-xs font-medium text-neutral-300">
              Your name
            </label>
            <input
              id="onboarding-name"
              type="text"
              autoComplete="name"
              maxLength={60}
              value={displayName}
              onChange={(event) => {
                setDisplayName(event.target.value);
                setAvatarError('');
              }}
              placeholder="What should we call you?"
              className="mb-5 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-base text-white outline-none transition placeholder:text-neutral-600 focus:border-white/30"
            />
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {avatarPresets.map((avatar) => {
                const value = presetAvatarValue(avatar.id);
                const selected = selectedAvatar === value;
                return (
                  <button
                    key={avatar.id}
                    type="button"
                    aria-label={`Choose ${avatar.name} avatar`}
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedAvatar(value);
                      setAvatarError('');
                    }}
                    className={`aspect-square rounded-2xl p-1 transition-all active:scale-95 ${
                      selected ? 'bg-white/[0.08] ring-1 ring-white/60' : 'bg-white/[0.02] hover:bg-white/[0.05]'
                    }`}>
                    <Avatar value={value} className="h-full w-full" alt={avatar.name} />
                  </button>
                );
              })}
            </div>
            {avatarError && <p role="alert" className="mt-4 text-center text-sm text-red-300">{avatarError}</p>}
            <button
              type="button"
              onClick={() => void finishAvatarChoice()}
              disabled={!sanitizeText(displayName, 60) || !selectedAvatar || avatarSaving}
              className="mt-6 w-full rounded-full bg-white py-4 text-[15px] font-semibold text-ink-950 transition-transform active:scale-[0.995] disabled:cursor-not-allowed disabled:opacity-40">
              {avatarSaving ? 'Saving…' : 'Continue'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <AuthScreen onSuccess={() => setStep(7)} onBack={() => setStep(4)} />;
}