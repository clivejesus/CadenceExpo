import { createContext, useContext } from 'react';

interface AppTourContextValue {
  startAppTour: () => void;
  isTourActive: boolean;
  setInstallPromptOpen: (open: boolean) => void;
}

export const AppTourContext = createContext<AppTourContextValue | null>(null);

export function useAppTour() {
  const context = useContext(AppTourContext);
  if (!context) throw new Error('useAppTour must be used within AppTourProvider');
  return context;
}
