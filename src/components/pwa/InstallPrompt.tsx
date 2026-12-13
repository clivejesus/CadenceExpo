import { useEffect, useRef, useState } from 'react';
import { DownloadIcon, ShareIcon } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { hasChosenAvatar } from '../../utils/onboarding';
import { useAppTour } from '../onboarding/AppTourContext';
import { Modal, ModalHeader } from '../ui/Modal';

const INSTALL_INTENT_KEY = 'cadence:install-after-signup';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function isStandalone(): boolean {
  const isAppleStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return window.matchMedia('(display-mode: standalone)').matches || isAppleStandalone;
}

function rememberInstallIntent(): void {
  try {
    sessionStorage.setItem(INSTALL_INTENT_KEY, '1');
  } catch (error) {
    console.warn('[pwa] could not persist install intent:', error);
  }
}

function clearInstallIntent(): void {
  try {
    sessionStorage.removeItem(INSTALL_INTENT_KEY);
  } catch (error) {
    console.warn('[pwa] could not clear install intent:', error);
  }
}

export function InstallPrompt() {
  const { user } = useAuth();
  const { setInstallPromptOpen } = useAppTour();
  const location = useLocation();
  const navigate = useNavigate();
  const promptWasVisible = useRef(false);
  const [installRequested, setInstallRequested] = useState(() => {
    if (new URLSearchParams(window.location.search).get('install') === '1') return true;
    try {
      return sessionStorage.getItem(INSTALL_INTENT_KEY) === '1';
    } catch (error) {
      console.warn('[pwa] could not read install intent:', error);
      return false;
    }
  });
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(isStandalone);
  const [installing, setInstalling] = useState(false);
  const [installError, setInstallError] = useState('');

  useEffect(() => {
    if (new URLSearchParams(location.search).get('install') !== '1') return;
    rememberInstallIntent();
    setInstallRequested(true);
  }, [location.search]);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setInstalled(true);
      setInstallRequested(false);
      clearInstallIntent();
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (!user || !installRequested || !isStandalone()) return;
    setInstalled(true);
    setInstallRequested(false);
    clearInstallIntent();
  }, [installRequested, user]);

  const closePrompt = () => {
    clearInstallIntent();
    setInstallRequested(false);

    const params = new URLSearchParams(location.search);
    params.delete('install');
    const search = params.toString();
    navigate(`${location.pathname}${search ? `?${search}` : ''}${location.hash}`, { replace: true });
  };

  const install = async () => {
    if (!installEvent) {
      closePrompt();
      return;
    }

    setInstalling(true);
    setInstallError('');
    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      setInstallEvent(null);
      if (choice.outcome === 'accepted') {
        setInstalled(true);
        closePrompt();
      }
    } catch (error) {
      console.error('[pwa] install prompt failed:', error);
      setInstallError('The install prompt could not be opened. Use your browser menu to install Kade.');
      setInstallEvent(null);
    } finally {
      setInstalling(false);
    }
  };

  const showPrompt = Boolean(user && hasChosenAvatar(user.id) && installRequested && !installed);
  const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  useEffect(() => {
    if (installRequested && !installed) {
      setInstallPromptOpen(true);
    } else if (!promptWasVisible.current) {
      setInstallPromptOpen(false);
    }
    if (showPrompt) promptWasVisible.current = true;
  }, [installRequested, installed, setInstallPromptOpen, showPrompt]);

  const handlePromptExit = () => {
    if (showPrompt) return;
    promptWasVisible.current = false;
    setInstallPromptOpen(false);
  };

  return (
    <Modal open={showPrompt} onClose={closePrompt} onExitComplete={handlePromptExit}>
      <ModalHeader
        eyebrow="Take Kade with you"
        title="Make focus feel at home."
        subtitle="Install Kade for a calmer, full-screen space that opens right from your home screen."
        onClose={closePrompt}
      />

      <div className="glass-strong mt-6 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-ember-500/15 text-ember-300">
            {isAppleMobile ? <ShareIcon className="h-5 w-5" /> : <DownloadIcon className="h-5 w-5" />}
          </div>
          <div>
            <p className="text-sm font-semibold text-white">
              {installEvent ? 'Ready when you are' : isAppleMobile ? 'Add Kade to your Home Screen' : 'Install from your browser'}
            </p>
            <p className="mt-1 text-xs leading-5 text-neutral-400">
              {installEvent
                ? 'Your browser will ask you to confirm. Nothing installs until you choose Install.'
                : isAppleMobile
                  ? 'Tap Share in Safari, then choose “Add to Home Screen”.'
                  : 'Open your browser menu and choose “Install Kade” or “Add to Home Screen”.'}
            </p>
          </div>
        </div>
      </div>

      {installError && <p role="alert" className="mt-4 text-xs leading-5 text-amber-200">{installError}</p>}

      <div className="mt-6 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => void install()}
          disabled={installing}
          className="w-full rounded-full bg-gradient-to-r from-ember-400 to-ember-600 py-3.5 text-sm font-semibold text-ink-950 transition-transform active:scale-[0.98] disabled:opacity-60">
          {installing ? 'Opening install options…' : installEvent ? 'Install Kade' : 'Got it'}
        </button>
        <button
          type="button"
          onClick={closePrompt}
          className="w-full rounded-full py-3 text-sm font-medium text-neutral-400 transition-colors hover:text-white active:text-white">
          Not now
        </button>
      </div>
    </Modal>
  );
}
