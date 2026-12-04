import { BlockingRule } from '../types/blocklist';

const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/g;
const BIDI_CHARS = /[\u202A-\u202E\u2066-\u2069]/g;

export function sanitizeText(input: unknown, maxLength = 120): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(CONTROL_CHARS, ' ')
    .replace(BIDI_CHARS, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeEmail(input: unknown): string {
  return typeof input === 'string'
    ? input.trim().toLowerCase().replace(CONTROL_CHARS, '').replace(BIDI_CHARS, '').slice(0, 254)
    : '';
}

export function sanitizeAvatarUrl(input: unknown): string {
  if (typeof input !== 'string') return '';
  const value = input.trim().replace(CONTROL_CHARS, '').replace(BIDI_CHARS, '');
  if (value.startsWith('preset:')) return value;
  if (value.length > 2_000_000) return '';
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(value)) return value;
  if (/^\/[a-z0-9/_\-.%]+\.(png|jpe?g|webp|gif)$/i.test(value)) return value;
  return /^https:\/\/[^\s]+$/i.test(value) ? value : '';
}

function sanitizeDomain(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const hostname = input
    .trim()
    .toLowerCase()
    .replace(CONTROL_CHARS, '')
    .replace(BIDI_CHARS, '')
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
    .replace(/^www\./, '')
    .split(/[/?#]/)[0]
    .split(':')[0];
  return /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(hostname)
    ? hostname
    : null;
}

export function sanitizeBlockingRules(input: unknown): BlockingRule[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((rule): rule is Record<string, unknown> => Boolean(rule) && typeof rule === 'object')
    .slice(0, 100)
    .map((rule) => ({
      id: sanitizeText(rule.id, 60),
      kind: rule.kind === 'app' || rule.kind === 'schedule' || rule.kind === 'website' ? rule.kind : 'website',
      title: sanitizeText(rule.title, 80),
      enabled: Boolean(rule.enabled),
      appIds: Array.isArray(rule.appIds) ? rule.appIds.map((id) => sanitizeText(id, 60)).filter(Boolean).slice(0, 50) : undefined,
      websites: Array.isArray(rule.websites)
        ? Array.from(new Set(rule.websites.map(sanitizeDomain).filter((domain): domain is string => domain !== null))).slice(0, 50)
        : undefined,
      days: Array.isArray(rule.days)
        ? rule.days.filter((day): day is number => Number.isInteger(day) && day >= 0 && day <= 6).slice(0, 7)
        : undefined,
      start: rule.start ? sanitizeText(rule.start, 5) : undefined,
      end: rule.end ? sanitizeText(rule.end, 5) : undefined,
      createdAt: typeof rule.createdAt === 'number' ? rule.createdAt : Date.now(),
    }));
}

export function clampInt(value: unknown, min: number, max: number): number {
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return min;
  return Math.min(max, Math.max(min, number));
}
