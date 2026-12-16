import "npm:@sentry/deno/import";
import * as Sentry from "npm:@sentry/deno";
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { FirebaseMessagingError, sendFirebaseMessage } from "../_shared/firebase-messaging.ts";

Sentry.init({ dsn: Deno.env.get("SENTRY_DSN") ?? "" });

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function err(message: string, status: number): Response {
  return new Response(message, { status, headers: CORS_HEADERS });
}

const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:support@kadestudy.cc";
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";
const FIREBASE_CONFIGURED = Boolean(
  Deno.env.get("FIREBASE_PROJECT_ID") &&
  Deno.env.get("FIREBASE_CLIENT_EMAIL") &&
  Deno.env.get("FIREBASE_PRIVATE_KEY")
);

const supabase = createClient(
  Deno.env.get("SUPABASE_URL") ?? "",
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  { auth: { persistSession: false } }
);

type PushSubscriptionRow = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};
type NativePushTokenRow = {
  id: string;
  user_id: string;
  token: string;
  platform: "android" | "ios";
};

// Sliding-window limiter backed by public.check_rate_limit (migration 009).
async function rateLimit(
  key: string,
  max: number,
  windowMs: number,
  lockMs: number
): Promise<{ allowed: boolean; retryAfterMs: number } | null> {
  try {
    const { data, error } = await supabase.rpc("check_rate_limit", {
      p_key: key,
      p_max: max,
      p_window_ms: windowMs,
      p_lock_ms: lockMs,
    });
    if (error) {
      console.error("[rate-limit] rpc error:", error);
      return null;
    }
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || typeof row.allowed !== "boolean") return null;
    return { allowed: row.allowed, retryAfterMs: Math.max(0, Number(row.retry_after_ms) || 0) };
  } catch (e) {
    console.error("[rate-limit] unexpected error:", e);
    return null;
  }
}

async function sendToSubscriptions(
  subs: PushSubscriptionRow[],
  payload: { title: string; body: string; url?: string; tag?: string }
): Promise<{ sent: number; pruned: number }> {
  let sent = 0;
  let pruned = 0;
  const staleIds: string[] = [];

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({
            title: payload.title,
            body: payload.body,
            url: payload.url ?? "/",
            tag: payload.tag ?? "cadence",
          })
        );
        sent += 1;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          staleIds.push(sub.id);
        } else {
          console.error("[send-push] delivery failed:", e);
        }
      }
    })
  );

  if (staleIds.length > 0) {
    await supabase.from("push_subscriptions").delete().in("id", staleIds);
    pruned = staleIds.length;
  }

  return { sent, pruned };
}

async function sendToNativeTokens(
  tokens: NativePushTokenRow[],
  payload: { title: string; body: string; url?: string; tag?: string },
): Promise<{ sent: number; failed: number; pruned: number; skipped: number }> {
  let sent = 0;
  let failed = 0;
  if (!FIREBASE_CONFIGURED) {
    return { sent, failed, pruned: 0, skipped: tokens.length };
  }
  const staleIds: string[] = [];
  await Promise.all(tokens.map(async (device) => {
    try {
      await sendFirebaseMessage(device.token, device.platform, payload);
      sent += 1;
    } catch (error) {
      if (error instanceof FirebaseMessagingError && error.unregistered) {
        staleIds.push(device.id);
      } else {
        failed += 1;
        console.error("[send-push] native delivery failed:", error);
      }
    }
  }));
  if (staleIds.length > 0) {
    const { error } = await supabase.from("native_push_tokens").delete().in("id", staleIds);
    if (error) {
      console.error("[send-push] failed to remove stale native tokens:", error);
    }
  }
  return { sent, failed, pruned: staleIds.length, skipped: 0 };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return err("Method not allowed", 405);
  }

  // Internal-only: require the shared cron secret.
  const cronSecret = req.headers.get("x-cron-secret") ?? "";
  if (!CRON_SECRET || cronSecret !== CRON_SECRET) {
    return err("Unauthorized", 401);
  }

  let body: { userId?: string; title?: string; body?: string; url?: string; tag?: string };
  try {
    body = await req.json();
  } catch {
    return err("Invalid JSON", 400);
  }

  if (!body.userId || !body.title) {
    return err("userId and title are required", 400);
  }

  // Cap outbound push per user (e.g. 30/min) so a bug or abuse can't spam them.
  const limit = await rateLimit(`send-push:${body.userId}`, 30, 60_000, 60_000);
  if (!limit) {
    return err("Rate limit service unavailable", 503);
  }
  if (!limit.allowed) {
    return new Response("Too many requests", {
      status: 429,
      headers: { ...CORS_HEADERS, "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) },
    });
  }

  // Bound and sanitize free-text fields before they reach a notification.
  const title = String(body.title).slice(0, 120);
  const message = String(body.body ?? "").slice(0, 300);
  const url = typeof body.url === "string" && /^\/[^\s]*$/.test(body.url) ? body.url : "/";
  const tag = typeof body.tag === "string" ? body.tag.slice(0, 60) : undefined;

  const [
    { data: subscriptions, error: subscriptionsError },
    { data: nativeTokens, error: nativeTokensError },
  ] = await Promise.all([
    supabase
      .from("push_subscriptions")
      .select("id, user_id, endpoint, p256dh, auth")
      .eq("user_id", body.userId),
    supabase
      .from("native_push_tokens")
      .select("id, user_id, token, platform")
      .eq("user_id", body.userId),
  ]);
  if (subscriptionsError || nativeTokensError) {
    console.error("[send-push] load subscriptions failed:", { subscriptionsError, nativeTokensError });
    return err("Failed to load subscriptions", 500);
  }

  if ((subscriptions?.length ?? 0) > 0) {
    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return err("VAPID keys not configured", 503);
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  }
  if ((nativeTokens?.length ?? 0) > 0 && !FIREBASE_CONFIGURED) {
    console.error("[send-push] Firebase service account not configured; skipping native devices");
  }

  try {
    const payload = {
      title,
      body: message,
      url,
      tag,
    };
    const webResult = subscriptions?.length
      ? await sendToSubscriptions(subscriptions as PushSubscriptionRow[], payload)
      : { sent: 0, pruned: 0 };
    const nativeResult = await sendToNativeTokens((nativeTokens ?? []) as NativePushTokenRow[], payload);
    return json({
      sent: webResult.sent + nativeResult.sent,
      failed: nativeResult.failed,
      pruned: webResult.pruned + nativeResult.pruned,
      nativeSkipped: nativeResult.skipped,
    });
  } catch (e) {
    console.error("[send-push] send failed:", e);
    return err("Failed to send", 502);
  }
});
