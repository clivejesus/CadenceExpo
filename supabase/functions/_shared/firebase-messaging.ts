const FIREBASE_PROJECT_ID = Deno.env.get("FIREBASE_PROJECT_ID") ?? "";
const FIREBASE_CLIENT_EMAIL = Deno.env.get("FIREBASE_CLIENT_EMAIL") ?? "";
const FIREBASE_PRIVATE_KEY = Deno.env.get("FIREBASE_PRIVATE_KEY") ?? "";
const OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";

type FirebasePayload = { title: string; body: string; url?: string; tag?: string };

export class FirebaseMessagingError extends Error {
  constructor(message: string, readonly unregistered = false) {
    super(message);
  }
}

let cachedAccessToken = "";
let cachedAccessTokenExpiresAt = 0;
let pendingAccessToken: Promise<string> | null = null;

function base64UrlEncode(value: Uint8Array): string {
  let binary = "";
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function pemToBytes(pem: string): Uint8Array {
  const content = pem
    .replace(/\\n/g, "\n")
    .replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, "");
  const binary = atob(content);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function requestAccessToken(now: number): Promise<string> {
  if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
    throw new Error("Firebase service account is not configured");
  }

  const header = base64UrlEncode(new TextEncoder().encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claims = base64UrlEncode(new TextEncoder().encode(JSON.stringify({
    iss: FIREBASE_CLIENT_EMAIL,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: OAUTH_TOKEN_URL,
    iat: now,
    exp: now + 3600,
  })));
  const unsignedAssertion = `${header}.${claims}`;
  const signingKey = await crypto.subtle.importKey(
    "pkcs8",
    pemToBytes(FIREBASE_PRIVATE_KEY),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    signingKey,
    new TextEncoder().encode(unsignedAssertion),
  ));
  const assertion = `${unsignedAssertion}.${base64UrlEncode(signature)}`;
  const response = await fetch(OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!response.ok) {
    throw new Error(`Firebase authorization failed with status ${response.status}`);
  }

  const result = await response.json();
  if (typeof result.access_token !== "string" || typeof result.expires_in !== "number") {
    throw new Error("Firebase authorization returned an invalid response");
  }
  cachedAccessToken = result.access_token;
  cachedAccessTokenExpiresAt = now + result.expires_in;
  return cachedAccessToken;
}

async function createAccessToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && cachedAccessTokenExpiresAt > now + 60) return cachedAccessToken;
  if (!pendingAccessToken) {
    pendingAccessToken = requestAccessToken(now).finally(() => {
      pendingAccessToken = null;
    });
  }
  return pendingAccessToken;
}

export async function sendFirebaseMessage(
  token: string,
  platform: "android" | "ios",
  payload: FirebasePayload,
): Promise<void> {
  const accessToken = await createAccessToken();
  const message: Record<string, unknown> = {
    token,
    notification: { title: payload.title, body: payload.body },
    data: {
      url: payload.url ?? "/",
      tag: payload.tag ?? "cadence",
    },
    apns: { payload: { aps: { sound: "default" } } },
  };
  if (platform === "android") {
    message.android = { notification: { channel_id: "reminders" } };
  }

  const response = await fetch(
    `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(FIREBASE_PROJECT_ID)}/messages:send`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ message }),
    },
  );
  if (response.ok) return;

  let unregistered = false;
  try {
    const result = await response.json();
    unregistered = result.error?.details?.some(
      (detail: { errorCode?: string }) => detail.errorCode === "UNREGISTERED",
    ) ?? false;
  } catch {
    // The status code is enough to report an FCM error when the body is not JSON.
  }
  throw new FirebaseMessagingError(
    `Firebase message delivery failed with status ${response.status}`,
    unregistered,
  );
}
