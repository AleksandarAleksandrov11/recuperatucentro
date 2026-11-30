/**
 * Eventos personalizados de Vercel Web Analytics (sin cookies). Si la persona ha desactivado la
 * analítica, no se envía nada. Nunca bloquea la interacción.
 * Eventos: cta_click {location}, form_step {step, step_name}, form_submit, form_error {step,
 * field, reason}, lead, whatsapp_auto.
 */
import { track as vercelTrack } from '@vercel/analytics';
import { analyticsAllowed } from './consent';

type Primitive = string | number | boolean | null;

// Cola compatible con el script de Vercel: los eventos previos a su carga no se pierden.
function ensureQueue(): void {
  if (typeof window.va === 'function') return;
  window.va = (event, properties) => {
    (window.vaq = window.vaq || []).push([event, properties]);
  };
}

export function trackEvent(name: string, data?: Record<string, Primitive>): void {
  if (!analyticsAllowed()) return;
  try {
    ensureQueue();
    vercelTrack(name, data);
  } catch {
    // nada
  }
}
