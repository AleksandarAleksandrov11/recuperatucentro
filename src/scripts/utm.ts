/**
 * Atribución: los UTM y el fbclid se leen de la URL en la primera página de la sesión y se guardan
 * en sessionStorage, para enviarlos con el lead aunque se recargue la página.
 * fbclid_ts es el momento en que se vio el fbclid y fbc el identificador de clic de Meta formado
 * con él (fb.1.<ms>.<fbclid>): solo se usan para la API de conversiones y el píxel. Nunca van a
 * la hoja de leads.
 */
import { TRACKING_KEYS, type TrackingKey } from '../lib/lead';

const KEY = 'rtc_attribution';

export type Attribution = Record<TrackingKey, string> & { fbclid_ts: number; fbc: string };

const empty = (): Attribution =>
  Object.assign(
    { fbclid_ts: 0, fbc: '' },
    Object.fromEntries(TRACKING_KEYS.map((k) => [k, ''])) as Record<TrackingKey, string>,
  );

let memory: Attribution | null = null;

export function captureAttribution(): void {
  const params = new URLSearchParams(window.location.search);
  const fresh = empty();
  for (const key of TRACKING_KEYS) fresh[key] = (params.get(key) ?? '').trim().slice(0, 200);
  const hasNew = TRACKING_KEYS.some((k) => fresh[k]);
  try {
    // Si la URL trae parámetros nuevos (otro anuncio), mandan ellos; si no, se conservan los guardados.
    if (!hasNew && window.sessionStorage.getItem(KEY)) return;
    if (fresh.fbclid) fresh.fbclid_ts = Date.now();
    if (/^[\w-]{6,500}$/.test(fresh.fbclid)) fresh.fbc = `fb.1.${fresh.fbclid_ts}.${fresh.fbclid}`;
    memory = fresh;
    window.sessionStorage.setItem(KEY, JSON.stringify(fresh));
  } catch {
    memory = fresh;
  }
}

export function getAttribution(): Attribution {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (raw) return { ...empty(), ...(JSON.parse(raw) as Partial<Attribution>) };
  } catch {
    // sessionStorage bloqueado
  }
  return memory ?? empty();
}
