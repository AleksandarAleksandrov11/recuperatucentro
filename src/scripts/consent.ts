/**
 * Consentimiento de cookies (AEPD). Se guarda en localStorage como `rtc_consent` =
 * {v, analytics, marketing, ts}. Caduca a los 12 meses o si cambia la versión `v`.
 * - analytics: Vercel Web Analytics y Speed Insights (no usan cookies). Solo se desactivan si la
 *   persona lo elige en "Configurar" o rechaza.
 * - marketing: Meta Pixel y eventos de visita de la API de conversiones. Solo con consentimiento.
 */

export const CONSENT_KEY = 'rtc_consent';
export const CONSENT_VERSION = 1;
const MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;
export const CONSENT_EVENT = 'rtc:consent';

export type Consent = { v: number; analytics: boolean; marketing: boolean; ts: number };

export function getConsent(): Consent | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<Consent>;
    if (
      data?.v !== CONSENT_VERSION ||
      typeof data.marketing !== 'boolean' ||
      typeof data.analytics !== 'boolean' ||
      typeof data.ts !== 'number' ||
      Date.now() - data.ts > MAX_AGE_MS
    ) {
      return null;
    }
    return { v: data.v, analytics: data.analytics, marketing: data.marketing, ts: data.ts };
  } catch {
    return null;
  }
}

/** Elección de esta página si el almacenamiento está bloqueado. */
let memory: Consent | null = null;

const current = (): Consent | null => getConsent() ?? memory;

export const hasMarketingConsent = (): boolean => current()?.marketing === true;

/** Analítica sin cookies: activa salvo que la persona la haya desactivado. */
export const analyticsAllowed = (): boolean => current()?.analytics !== false;

export const hasDecided = (): boolean => current() !== null;

export function saveConsent(choice: { analytics: boolean; marketing: boolean }): Consent {
  const consent: Consent = { v: CONSENT_VERSION, ...choice, ts: Date.now() };
  memory = consent;
  try {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify(consent));
  } catch {
    // Almacenamiento bloqueado: la elección vale solo para esta página.
  }
  document.dispatchEvent(new CustomEvent<Consent>(CONSENT_EVENT, { detail: consent }));
  return consent;
}

export function onConsentChange(callback: (consent: Consent) => void): void {
  document.addEventListener(CONSENT_EVENT, (event) => {
    callback((event as CustomEvent<Consent>).detail);
  });
}
