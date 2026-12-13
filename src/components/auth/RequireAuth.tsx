import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { hasChosenAvatar } from '../../utils/onboarding';
import { PageSkeletonForPath } from '../ui/LoadingSkeleton';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const requestedRoom = /^\/app\/shared\/[a-f0-9]{32}$/.test(location.pathname)
    ? location.pathname
    : null;
  const signInPath = requestedRoom
    ? `/signup?returnTo=${encodeURIComponent(requestedRoom)}`
    : '/';

  if (loading) {
    return <PageSkeletonForPath path={location.pathname} />;
  }

  if (!user) return <Navigate to={signInPath} replace />;
  if (!user.emailConfirmed) return <Navigate to="/signup" replace />;
  if (!hasChosenAvatar(user.id)) return <Navigate to={signInPath} replace />;

  return <>{children}</>;
}