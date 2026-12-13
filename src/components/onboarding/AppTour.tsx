import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { consumePendingAppTour, hasCompletedAppTour, markAppTourCompleted } from '../../utils/onboarding';
import { AppTourContext } from './AppTourContext';

const tourSteps = [
  {
    path: '/app/home',
    target: '[data-tour="home-focus"]',
    title: 'Start with today',
    description: 'We’ll take this one screen at a time. Home is a quick check-in on your day, and a place to start one focus session whenever you feel ready. No rush—you can explore at your own pace.'
  },
  {
    path: '/app/planner',
    target: '[data-tour="planner-add-task"]',
    title: 'Get it out of your head',
    description: 'Add a task, choose when it’s due, and estimate a few focus blocks. A small plan is enough—you can change it anytime.'
  },
  {
    path: '/app/focus',
    target: '[data-tour="focus-duration"]',
    title: 'Focus on one thing',
    description: 'Pick a length that feels manageable and press Start Focusing. Take a break when you need one; your progress can be resumed.'
  },
  {
    path: '/app/shared',
    target: '[data-tour="shared-room-create"]',
    title: 'Focus alongside someone',
    description: "When you'd like company, choose Shared Focus from the Focus screen. Set a session length and optional task list, then share the private room link so others can join the same timer."
  },
  {
    path: '/app/insights',
    target: '[data-tour="insights-chart"]',
    title: 'Notice what’s working',
    description: 'Your sessions add up here over time. Use these patterns as helpful feedback, not another thing to be perfect at.'
  },
  {
    path: '/app/profile',
    target: '[data-tour="profile-focus-settings"]',
    title: 'Make it feel like yours',
    description: 'Set your usual session length, breaks, and reminders here. You can come back and replay this tour from Settings whenever you like.'
  }
];

interface Spotlight {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface TooltipPosition {
  top: number;
  left: number;
  width: number;
  height: number;
  arrowLeft: number;
  placement: 'above' | 'below';
}

export function AppTourProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [activeStep, setActiveStep] = useState<number | null>(null);
  const [installPromptOpen, setInstallPromptOpen] = useState(() => {
    if (new URLSearchParams(window.location.search).get('install') === '1') return true;
    try {
      return window.sessionStorage.getItem('cadence:install-after-signup') === '1';
    } catch (error) {
      console.warn('[pwa] could not read install intent:', error);
      return false;
    }
  });
  const [spotlight, setSpotlight] = useState<Spotlight | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState<TooltipPosition | null>(null);
  const returnPathRef = useRef('/app/home');
  const autoStartedForRef = useRef<string | null>(null);
  const tooltipRef = useRef<HTMLElement>(null);

  const beginTour = useCallback((returnPath: string) => {
    returnPathRef.current = returnPath;
    setSpotlight(null);
    setTooltipPosition(null);
    setActiveStep(0);
    navigate(tourSteps[0].path, { replace: true });
  }, [navigate]);

  const startAppTour = useCallback(() => {
    if (!user || installPromptOpen || new URLSearchParams(location.search).get('install') === '1') return;
    beginTour(`${location.pathname}${location.search}`);
  }, [beginTour, installPromptOpen, location.pathname, location.search, user]);

  useEffect(() => {
    if (!user) {
      autoStartedForRef.current = null;
      return;
    }
    if (
      !location.pathname.startsWith('/app')
      || installPromptOpen
      || new URLSearchParams(location.search).get('install') === '1'
    ) return;
    if (autoStartedForRef.current === user.id) return;
    autoStartedForRef.current = user.id;
    const pending = consumePendingAppTour(user.id);
    if (pending && !hasCompletedAppTour(user.id)) {
      beginTour(`${location.pathname}${location.search}`);
    }
  }, [beginTour, installPromptOpen, location.pathname, location.search, user]);

  const step = activeStep === null ? null : tourSteps[activeStep];

  useEffect(() => {
    if (!step) return;
    if (location.pathname !== step.path) {
      navigate(step.path, { replace: true });
      return;
    }

    let element: HTMLElement | null = null;
    let updateFrame: number | null = null;

    const updateSpotlight = () => {
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const padding = 8;
      const left = Math.max(12, rect.left - padding);
      const top = Math.max(12, rect.top - padding);
      const right = Math.min(window.innerWidth - 12, rect.right + padding);
      const bottom = Math.min(window.innerHeight - 12, rect.bottom + padding);
      if (right <= left || bottom <= top) return;

      const width = right - left;
      const height = bottom - top;
      setSpotlight({ top, left, width, height });

      const viewportPadding = 16;
      const tooltipWidth = Math.min(360, Math.max(0, window.innerWidth - viewportPadding * 2));
      const tooltipHeight = tooltipRef.current?.getBoundingClientRect().height ?? 220;
      const availableBelow = window.innerHeight - bottom - 14 - viewportPadding;
      const availableAbove = top - 14 - viewportPadding;
      const placeBelow = availableBelow >= tooltipHeight
        || (availableAbove < tooltipHeight && availableBelow >= availableAbove);
      const desiredTop = placeBelow ? bottom + 14 : top - tooltipHeight - 14;
      const tooltipTop = Math.max(
        viewportPadding,
        Math.min(desiredTop, window.innerHeight - tooltipHeight - viewportPadding)
      );
      const tooltipLeft = Math.min(
        window.innerWidth - tooltipWidth - viewportPadding,
        Math.max(viewportPadding, left + width / 2 - tooltipWidth / 2)
      );
      const arrowLeft = Math.min(
        tooltipWidth - 28,
        Math.max(28, left + width / 2 - tooltipLeft)
      );
      setTooltipPosition({
        top: tooltipTop,
        left: tooltipLeft,
        width: tooltipWidth,
        height: tooltipHeight,
        arrowLeft,
        placement: placeBelow ? 'below' : 'above'
      });
    };

    const scheduleSpotlightUpdate = () => {
      if (updateFrame !== null) return;
      updateFrame = window.requestAnimationFrame(() => {
        updateFrame = null;
        updateSpotlight();
      });
    };

    let cleanupTarget: (() => void) | null = null;
    const findTarget = () => {
      const target = document.querySelector<HTMLElement>(step.target);
      if (!target) return;

      element = target;
      window.addEventListener('resize', scheduleSpotlightUpdate);
      window.addEventListener('scroll', scheduleSpotlightUpdate, true);
      const resizeObserver = new ResizeObserver(scheduleSpotlightUpdate);
      resizeObserver.observe(target);
      target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      scheduleSpotlightUpdate();
      observer.disconnect();

      cleanupTarget = () => {
        resizeObserver.disconnect();
        window.removeEventListener('resize', scheduleSpotlightUpdate);
        window.removeEventListener('scroll', scheduleSpotlightUpdate, true);
      };
    };

    const observer = new MutationObserver(findTarget);
    const tooltipResizeObserver = new ResizeObserver(scheduleSpotlightUpdate);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-tour']
    });
    if (tooltipRef.current) tooltipResizeObserver.observe(tooltipRef.current);
    findTarget();

    return () => {
      observer?.disconnect();
      tooltipResizeObserver.disconnect();
      cleanupTarget?.();
      if (updateFrame !== null) window.cancelAnimationFrame(updateFrame);
    };
  }, [location.pathname, navigate, step]);

  const finishTour = useCallback(() => {
    if (user) markAppTourCompleted(user.id);
    setActiveStep(null);
    setSpotlight(null);
    setTooltipPosition(null);
    navigate(returnPathRef.current, { replace: true });
  }, [navigate, user]);

  const nextStep = () => {
    if (activeStep === null) return;
    if (activeStep === tourSteps.length - 1) {
      finishTour();
    } else {
      setActiveStep(activeStep + 1);
    }
  };

  const previousStep = () => {
    if (activeStep === null || activeStep === 0) return;
    setActiveStep(activeStep - 1);
  };

  useEffect(() => {
    if (activeStep !== null) {
      tooltipRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    }
  }, [activeStep]);

  useEffect(() => {
    if (activeStep === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finishTour();
      if (event.key === 'Tab' && tooltipRef.current) {
        const buttons = tooltipRef.current.querySelectorAll<HTMLButtonElement>('button');
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeStep, finishTour]);

  const tourOverlay = activeStep !== null && step ? (
    <>
      <div aria-hidden="true" className="fixed inset-0 z-[70] bg-transparent" />
      {spotlight && (
        <svg
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[71] h-full w-full"
          viewBox={`0 0 ${window.innerWidth} ${window.innerHeight}`}
          preserveAspectRatio="none">
          <defs>
            <mask id="app-tour-spotlight-mask" maskUnits="userSpaceOnUse">
              <rect width={window.innerWidth} height={window.innerHeight} fill="white" />
              <rect
                x={spotlight.left}
                y={spotlight.top}
                width={spotlight.width}
                height={spotlight.height}
                rx="20"
                fill="black" />
            </mask>
          </defs>
          <rect
            width={window.innerWidth}
            height={window.innerHeight}
            fill="rgba(4,6,9,0.78)"
            mask="url(#app-tour-spotlight-mask)" />
          <rect
            x={spotlight.left}
            y={spotlight.top}
            width={spotlight.width}
            height={spotlight.height}
            rx="20"
            fill="none"
            stroke="#fb923c"
            strokeWidth="2.5" />
        </svg>
      )}
      {tooltipPosition && (
        <span
          aria-hidden="true"
          className={`fixed z-[72] h-3 w-3 rotate-45 border-white/[0.12] bg-[#171b20] ${
            tooltipPosition.placement === 'below'
              ? 'border-l border-t'
              : 'border-b border-r'
          }`}
          style={{
            top: tooltipPosition.placement === 'below'
              ? tooltipPosition.top - 6
              : tooltipPosition.top + tooltipPosition.height - 6,
            left: tooltipPosition.left + tooltipPosition.arrowLeft - 6
          }} />
      )}
      <AnimatePresence mode="wait" initial={false}>
        <motion.section
          key={activeStep}
          ref={tooltipRef}
          data-tour-step={activeStep}
          role="dialog"
          aria-modal="true"
          aria-labelledby="app-tour-title"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          onAnimationComplete={() => {
            if (tooltipRef.current?.dataset.tourStep === String(activeStep)) {
              tooltipRef.current.querySelector<HTMLButtonElement>('button')?.focus();
            }
          }}
          className="fixed z-[73] max-h-[min(24rem,calc(100dvh-2rem))] overflow-y-auto rounded-[22px] border border-white/[0.12] bg-[#171b20] p-5 shadow-[0_16px_40px_rgba(0,0,0,0.55)] sm:p-5"
          style={tooltipPosition ?? {
            top: 'calc(50% - 8rem)',
            left: 'max(1rem, calc((100vw - 22.5rem) / 2))',
            width: 'min(22.5rem, calc(100vw - 2rem))'
          }}>
          <div className="flex items-center justify-between gap-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-400">
              Kade <span className="mx-1.5 text-neutral-700">/</span> Quick tour
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ember-300">
              {String(activeStep + 1).padStart(2, '0')} <span className="text-neutral-600">of</span> {String(tourSteps.length).padStart(2, '0')}
            </p>
          </div>
          <div aria-hidden="true" className="mt-3 flex gap-1">
            {tourSteps.map((tourStep, index) => (
              <span
                key={tourStep.path}
                className={`h-0.5 flex-1 rounded-full transition-colors ${
                  index < activeStep ? 'bg-ember-400/70' : index === activeStep ? 'bg-ember-300' : 'bg-white/10'
                }`} />
            ))}
          </div>
          <h2 id="app-tour-title" className="mt-4 font-display text-xl leading-tight text-white">
            {step.title}
          </h2>
          <p className="mt-2 text-sm leading-6 text-neutral-300">{step.description}</p>
          <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/[0.08] pt-3">
            <button
              type="button"
              onClick={finishTour}
              className="rounded-full px-2 py-2 text-xs font-medium text-neutral-400 transition-colors hover:text-neutral-200">
              Skip
            </button>
            <div className="flex gap-2">
              {activeStep > 0 && (
                <button
                  type="button"
                  onClick={previousStep}
                  className="rounded-full border border-white/[0.12] px-4 py-2 text-xs font-semibold text-neutral-200 transition-colors hover:bg-white/[0.06]">
                  Back
                </button>
              )}
              <button
                type="button"
                onClick={nextStep}
                className="rounded-full bg-ember-400 px-5 py-2 text-xs font-bold text-ink-950 transition-colors hover:bg-ember-300 active:scale-[0.98]">
                {activeStep === tourSteps.length - 1 ? 'Finish' : 'Next'}
              </button>
            </div>
          </div>
        </motion.section>
      </AnimatePresence>
    </>
  ) : null;

  return (
    <AppTourContext.Provider value={{
      startAppTour,
      isTourActive: activeStep !== null,
      setInstallPromptOpen
    }}>
      {children}
      {tourOverlay && createPortal(tourOverlay, document.body)}
    </AppTourContext.Provider>
  );
}
