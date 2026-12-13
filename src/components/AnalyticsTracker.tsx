import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { trackAnalyticsEvent } from '../lib/analytics';

const pageNames: Record<string, string> = {
  '/': 'onboarding',
  '/signup': 'sign_up',
  '/sign-in': 'sign_in',
  '/privacy': 'privacy_policy',
  '/terms': 'terms_of_service',
  '/app': 'home',
  '/app/home': 'home',
  '/app/focus': 'focus',
  '/app/shared': 'shared_focus',
  '/app/insights': 'insights',
  '/app/leaderboard': 'leaderboard',
  '/app/planner': 'planner',
  '/app/blocking': 'blocking_rules',
  '/app/profile': 'profile'
};

function getPageName(pathname: string): string {
  if (pathname.startsWith('/app/shared/')) return 'shared_focus';
  return pageNames[pathname] ?? 'other';
}

export function AnalyticsTracker() {
  const { pathname } = useLocation();

  useEffect(() => {
    trackAnalyticsEvent('page_viewed', { page: getPageName(pathname) });
  }, [pathname]);

  return null;
}
