/**
 * Meta Pixel cargado de forma programática y SOLO con consentimiento de marketing y con un ID
 * configurado (src/config/site.ts o PUBLIC_META_PIXEL_ID). Sin <noscript>: la imagen de reserva
 * enviaría un PageView sin consentimiento.
 * Píxel: Impulso 360 - Recupera tu centro (955889623455481), el mismo de los anuncios anteriores.
 * Eventos y parámetros cerrados (AllowedEvent y SafeParams): nunca el nombre, el teléfono ni las
 * respuestas del formulario.
 *
 * Otros píxeles (TikTok, Google): se añadirían aquí con la misma lógica, en loadMarketingTags()
 * y revokeMarketingTags(), que boot.ts llama según el consentimiento de marketing.
 */
import { hasMarketingConsent } from './consent';
import { getAttribution } from './utm';
import { pageViewId, readCookie, sendVisit } from './meta-events';

type FbqFn = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  disablePushState?: boolean;
  queue: unknown[];
  push: FbqFn;
  loaded: boolean;
  version: string;
};

declare global {
  interface Window {
    fbq?: FbqFn;
    _fbq?: FbqFn;
  }
}

const FBEVENTS_SRC = 'https://connect.facebook.net/en_US/fbevents.js';

let initialized = false;
let revoked = false;

/** Equivalente al snippet base de Meta, sin script en línea (compatible con la CSP). */
function installSnippet(): void {
  if (window.fbq) return;
  const n = function (...args: unknown[]) {
    if (n.callMethod) n.callMethod(...args);
    else n.queue.push(args);
  } as FbqFn;
  window.fbq = n;
  if (!window._fbq) window._fbq = n;
  n.push = n;
  n.loaded = true;
  n.version = '2.0';
  n.queue = [];
  // Sin PageView automático al cambiar la URL (los CTA ponen #formulario con replaceState): un
  // solo PageView por página.
  n.disablePushState = true;
  const t = document.createElement('script');
  t.async = true;
  t.src = FBEVENTS_SRC;
  document.head.appendChild(t);
}

export const getPixelId = (): string => document.documentElement.dataset.pixelId ?? '';

const FBC_MAX_AGE = 90 * 24 * 60 * 60;

/** Guarda el fbclid del anuncio en la cookie _fbc (formato de Meta). Solo con consentimiento. */
function storeFbc(): void {
  const attribution = getAttribution();
  const fbclid = attribution.fbclid.trim();
  if (!fbclid || !/^[\w-]{6,500}$/.test(fbclid)) return;
  if (readCookie('_fbc').endsWith(`.${fbclid}`)) return;
  const value = attribution.fbc || `fb.1.${attribution.fbclid_ts || Date.now()}.${fbclid}`;
  const parts = window.location.hostname.split('.');
  const domains = parts.length > 1 ? parts.map((_, i) => parts.slice(i).join('.')).reverse() : [];
  const base = `_fbc=${encodeURIComponent(value)}; max-age=${FBC_MAX_AGE}; path=/; SameSite=Lax`;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  for (const domain of domains.slice(1)) {
    document.cookie = `${base}; domain=.${domain}${secure}`;
    if (readCookie('_fbc') === value) return;
  }
  document.cookie = `${base}${secure}`;
}

const isLanding = () => document.documentElement.hasAttribute('data-landing');

/** Carga el píxel y envía el PageView (también por la CAPI, con el mismo event_id). */
export function loadPixel(): void {
  const pixelId = getPixelId();
  if (!pixelId || !hasMarketingConsent()) return;
  storeFbc();
  if (initialized) {
    if (revoked) {
      revoked = false;
      window.fbq?.('consent', 'grant');
      window.fbq?.('track', 'PageView', {}, { eventID: pageViewId });
    }
    return;
  }
  installSnippet();
  // Sin eventos automáticos ni advanced matching automático: Meta no lee botones ni campos.
  window.fbq?.('set', 'autoConfig', false, pixelId);
  window.fbq?.('consent', 'grant');
  window.fbq?.('init', pixelId);
  window.fbq?.('track', 'PageView', {}, { eventID: pageViewId });
  if (isLanding()) sendVisit('PageView', pageViewId);
  initialized = true;
  revoked = false;
}

function deleteCookie(name: string): void {
  const parts = window.location.hostname.split('.');
  const domains = [''];
  for (let i = 0; i < parts.length - 1; i += 1) domains.push(`.${parts.slice(i).join('.')}`);
  const expires = 'Thu, 01 Jan 1970 00:00:00 GMT';
  for (const domain of domains) {
    document.cookie = `${name}=; expires=${expires}; path=/${domain ? `; domain=${domain}` : ''}`;
  }
}

/** Retira el consentimiento: revoke, borra _fbp y _fbc y no envía más eventos. */
export function revokePixel(): void {
  revoked = true;
  if (window.fbq) window.fbq('consent', 'revoke');
  deleteCookie('_fbp');
  deleteCookie('_fbc');
}

type StandardEvent = 'PageView' | 'ViewContent' | 'Lead' | 'Contact';
type CustomEvent = 'FormStart' | 'FormStep';
type AllowedEvent = StandardEvent | CustomEvent;
const CUSTOM_EVENTS: readonly AllowedEvent[] = ['FormStart', 'FormStep'];
const STEP_NAMES = ['repite', 'origen', 'terapia', 'nombre', 'whatsapp'] as const;

type ContentName = 'Formulario' | 'Taller gratuito';
const CONTENT_NAMES: readonly ContentName[] = ['Formulario', 'Taller gratuito'];

export type SafeParams = {
  content_name?: ContentName;
  step?: number;
  step_name?: (typeof STEP_NAMES)[number];
};

/** Solo pasan los valores previstos. */
function sanitize(params: SafeParams): SafeParams {
  const safe: SafeParams = {};
  if (params.content_name && CONTENT_NAMES.includes(params.content_name))
    safe.content_name = params.content_name;
  if (params.step !== undefined && params.step >= 1 && params.step <= STEP_NAMES.length)
    safe.step = params.step;
  if (params.step_name && STEP_NAMES.includes(params.step_name)) safe.step_name = params.step_name;
  return safe;
}

export const isPixelActive = (): boolean =>
  initialized && !revoked && hasMarketingConsent() && Boolean(window.fbq);

/** Evento del píxel. No hace nada sin consentimiento o sin ID. */
export function track(
  event: AllowedEvent,
  params: SafeParams = {},
  opts: { eventID?: string } = {},
): void {
  if (!isPixelActive() || !window.fbq) return;
  const options = opts.eventID ? { eventID: opts.eventID } : undefined;
  window.fbq(
    CUSTOM_EVENTS.includes(event) ? 'trackCustom' : 'track',
    event,
    sanitize(params),
    options,
  );
}

/**
 * Lead del píxel: una sola vez por event_id (sessionStorage), con content_name «Taller gratuito» y
 * sin ningún dato de la persona. El event_id es el del envío (el mismo que usaría la CAPI para no
 * contar dos veces). Devuelve true si salió.
 */
export function trackLead(eventId: string): boolean {
  if (!isPixelActive() || !window.fbq) return false;
  const key = `rtc_lead_${eventId}`;
  try {
    if (window.sessionStorage.getItem(key)) return false;
    window.sessionStorage.setItem(key, '1');
  } catch {
    // sin sessionStorage: sale igualmente
  }
  track('Lead', { content_name: 'Taller gratuito' }, { eventID: eventId });
  return true;
}

/** Hueco para otras etiquetas de marketing (TikTok, Google...) con el mismo consentimiento. */
export function loadMarketingTags(): void {
  loadPixel();
  // loadTikTok(); loadGoogleAds();  (añadir aquí, y su dominio en la CSP de vercel.json)
}

export function revokeMarketingTags(): void {
  revokePixel();
  // revokeTikTok(); revokeGoogleAds();
}
