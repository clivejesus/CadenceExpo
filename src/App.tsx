import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import * as Sentry from '@sentry/react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './contexts/AuthContext';
import { AppDataProvider } from './contexts/AppDataContext';
import { SettingsProvider } from './contexts/SettingsContext';
import { RequireAuth } from './components/auth/RequireAuth';
import { AnalyticsTracker } from './components/AnalyticsTracker';
import { AppLayout } from './components/layout/AppLayout';
import { AppTourProvider } from './components/onboarding/AppTour';
import { AuthPageSkeleton, OnboardingPageSkeleton, PageSkeleton } from './components/ui/LoadingSkeleton';

const SentryRoutes = Sentry.wrapReactRouterRouting(Routes);
const OnboardingFlow = lazy(() => import('./pages/OnboardingFlow').then((m) => ({ default: m.OnboardingFlow })));
const AuthScreen = lazy(() => import('./components/auth/AuthScreen').then((m) => ({ default: m.AuthScreen })));
const Home = lazy(() => import('./pages/Home').then((m) => ({ default: m.Home })));
const Focus = lazy(() => import('./pages/Focus').then((m) => ({ default: m.Focus })));
const SharedFocus = lazy(() => import('./pages/SharedFocus').then((m) => ({ default: m.SharedFocus })));
const Planner = lazy(() => import('./pages/Planner').then((m) => ({ default: m.Planner })));
const Profile = lazy(() => import('./pages/Profile').then((m) => ({ default: m.Profile })));
const Insights = lazy(() => import('./pages/Insights').then((m) => ({ default: m.Insights })));
const Leaderboard = lazy(() => import('./pages/Leaderboard').then((m) => ({ default: m.Leaderboard })));
const BlockingRules = lazy(() => import('./pages/BlockingRules').then((m) => ({ default: m.BlockingRules })));
const PrivacyPolicy = lazy(() => import('./pages/Legal').then((m) => ({ default: m.PrivacyPolicy })));
const TermsOfService = lazy(() => import('./pages/Legal').then((m) => ({ default: m.TermsOfService })));
const InstallPrompt = lazy(() => import('./components/pwa/InstallPrompt').then((m) => ({ default: m.InstallPrompt })));

function NotFoundRedirect() {
  const location = useLocation();
  return <Navigate to={location.pathname.startsWith('/app') ? '/app/home' : '/'} replace />;
}

function SignInRoute() {
  const navigate = useNavigate();
  return (
    <AuthScreen
      onSuccess={() => navigate('/app/home', { replace: true })}
      onBack={() => navigate('/app/home', { replace: true })}
    />
  );
}

function ErrorFallback() {
  const [isOffline, setIsOffline] = useState(() => !navigator.onLine);
  const wasOffline = useRef(!navigator.onLine);

  useEffect(() => {
    const handleOffline = () => {
      wasOffline.current = true;
      setIsOffline(true);
    };
    const handleOnline = () => {
      setIsOffline(false);
      if (wasOffline.current) {
        wasOffline.current = false;
        window.location.reload();
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  return (
    <div className="flex min-h-[100dvh] w-full flex-col items-center justify-center gap-4 bg-ink-950 px-6 text-center">
      <p className="font-display text-xl text-white">Something went wrong</p>
      <p className="max-w-xs text-sm text-neutral-400">
        {isOffline
          ? 'You’re offline. Kade will reload automatically when your connection returns.'
          : 'An unexpected error occurred. Your data is safe — try loading Kade again.'}
      </p>
      {!isOffline && (
        <button
          onClick={() => window.location.reload()}
          className="rounded-full bg-white px-6 py-3 text-sm font-semibold text-ink-950 active:scale-[0.98]">
          Try again
        </button>
      )}
    </div>
  );
}

export function App() {
  return (
    <Sentry.ErrorBoundary fallback={<ErrorFallback />}>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <SettingsProvider>
            <AppDataProvider>
              <div className="h-[100dvh] w-full overflow-hidden bg-ink-950">
                <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <AnalyticsTracker />
              <AppTourProvider>
              <SentryRoutes>
                <Route
                  path="/"
                  element={
                    <Suspense fallback={<OnboardingPageSkeleton />}>
                      <OnboardingFlow />
                    </Suspense>
                  }
                />
                <Route
                  path="/sign-in"
                  element={
                    <Suspense fallback={<AuthPageSkeleton />}>
                      <SignInRoute />
                    </Suspense>
                  }
                />
                <Route
                  path="/signup"
                  element={
                    <Suspense fallback={<AuthPageSkeleton />}>
                      <OnboardingFlow />
                    </Suspense>
                  }
                />
                <Route
                  path="/privacy"
                  element={
                    <Suspense fallback={<PageSkeleton variant="legal" />}>
                      <PrivacyPolicy />
                    </Suspense>
                  }
                />
                <Route
                  path="/terms"
                  element={
                    <Suspense fallback={<PageSkeleton variant="legal" />}>
                      <TermsOfService />
                    </Suspense>
                  }
                />
                <Route
                  path="/app"
                  element={
                    <RequireAuth>
                      <AppLayout />
                    </RequireAuth>
                  }>
                  <Route index element={<Navigate to="home" replace />} />
                  <Route
                    path="home"
                    element={
                      <Suspense fallback={<PageSkeleton variant="home" />}>
                        <Home />
                      </Suspense>
                    }
                  />
                  <Route
                    path="focus"
                    element={
                      <Suspense fallback={<PageSkeleton variant="focus" />}>
                        <Focus />
                      </Suspense>
                    }
                  />
                  <Route
                    path="shared/:inviteCode?"
                    element={
                      <Suspense fallback={<PageSkeleton variant="shared" />}>
                        <SharedFocus />
                      </Suspense>
                    }
                  />
                  <Route
                    path="insights"
                    element={
                      <Suspense fallback={<PageSkeleton variant="insights" />}>
                        <Insights />
                      </Suspense>
                    }
                  />
                  <Route
                    path="leaderboard"
                    element={
                      <Suspense fallback={<PageSkeleton variant="leaderboard" />}>
                        <Leaderboard />
                      </Suspense>
                    }
                  />
                  <Route
                    path="planner"
                    element={
                      <Suspense fallback={<PageSkeleton variant="planner" />}>
                        <Planner />
                      </Suspense>
                    }
                  />
                  <Route
                    path="blocking"
                    element={
                      <Suspense fallback={<PageSkeleton variant="blocking" />}>
                        <BlockingRules />
                      </Suspense>
                    }
                  />
                  <Route
                    path="profile"
                    element={
                      <Suspense fallback={<PageSkeleton variant="profile" />}>
                        <Profile />
                      </Suspense>
                    }
                  />
                </Route>
                <Route path="*" element={<NotFoundRedirect />} />
              </SentryRoutes>
              <Suspense fallback={null}>
                <InstallPrompt />
              </Suspense>
              </AppTourProvider>
            </BrowserRouter>
            <Toaster
              position="top-center"
              gap={8}
              offset={{ top: 'max(1.25rem, env(safe-area-inset-top))' }}
              mobileOffset={{ top: 'max(0.875rem, env(safe-area-inset-top))' }}
              toastOptions={{
                unstyled: true,
                className: 'w-full flex justify-center',
                style: { width: 'min(420px, calc(100vw - 24px))' }
              }}
              icons={{ close: null }}
            />
              </div>
            </AppDataProvider>
          </SettingsProvider>
        </AuthProvider>
      </MotionConfig>
    </Sentry.ErrorBoundary>
  );
}