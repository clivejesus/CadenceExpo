type PostHogClient = typeof import('posthog-js').default;
type AnalyticsAction =
  | { type: 'identify'; userId: string }
  | { type: 'reset' }
  | { type: 'capture'; event: string; properties: Record<string, string | number | boolean> };

let posthogClient: PostHogClient | null = null;
let initializationStarted = false;
const pendingActions: AnalyticsAction[] = [];

function runAction(client: PostHogClient, action: AnalyticsAction): void {
  if (action.type === 'identify') client.identify(action.userId);
  else if (action.type === 'reset') client.reset();
  else client.capture(action.event, action.properties);
}

function runOrQueue(action: AnalyticsAction): void {
  if (posthogClient) {
    runAction(posthogClient, action);
  } else if (initializationStarted) {
    pendingActions.push(action);
  }
}

export function initializeAnalytics(): void {
  if (initializationStarted) return;
  const projectKey = import.meta.env.POSTHOG_KEY?.trim();
  if (!projectKey) return;

  initializationStarted = true;
  void import('posthog-js')
    .then(({ default: posthog }) => {
      posthog.init(projectKey, {
        api_host: import.meta.env.POSTHOG_HOST?.trim() || 'https://us.i.posthog.com',
        autocapture: false,
        capture_pageview: false,
        capture_pageleave: false,
        disable_session_recording: true,
        persistence: 'localStorage',
        save_campaign_params: false,
        save_referrer: false,
        property_denylist: [
          '$current_url',
          '$pathname',
          '$referrer',
          '$referring_domain',
          '$initial_current_url',
          '$initial_pathname',
          '$initial_referrer',
          '$initial_referring_domain',
          '$session_entry_current_url',
          '$session_entry_pathname',
          '$session_entry_referrer',
          '$prev_pageview_pathname'
        ],
        person_profiles: 'identified_only'
      });
      posthogClient = posthog;
      pendingActions.splice(0).forEach((action) => runAction(posthog, action));
    })
    .catch((error: unknown) => {
      console.error('[analytics] failed to initialize PostHog:', error);
      pendingActions.length = 0;
    });
}

export function identifyAnalyticsUser(userId: string): void {
  runOrQueue({ type: 'identify', userId });
}

export function resetAnalyticsIdentity(): void {
  runOrQueue({ type: 'reset' });
}

export function trackAnalyticsEvent(
  event: string,
  properties: Record<string, string | number | boolean> = {}
): void {
  runOrQueue({ type: 'capture', event, properties });
}
