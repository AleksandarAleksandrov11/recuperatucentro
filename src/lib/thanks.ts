/**
 * Gracias del formulario sin JS: /api/lead guarda en una cookie corta (10 min, solo para /gracias,
 * HttpOnly) el nombre y la respuesta del paso 1, para que /gracias abra WhatsApp con el mensaje
 * escrito. Solo servidor.
 */
import { cleanText, isRepite, whatsappMessage } from './lead';
import { SITE } from '../config/site';

export const THANKS_COOKIE = 'rtc_gracias';

export function encodeThanks(nombre: string, repite: string): string {
  return Buffer.from(JSON.stringify({ n: nombre, r: repite }), 'utf8').toString('base64url');
}

export function decodeThanks(value: string): { nombre: string; repite: string } | null {
  try {
    const data = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as {
      n?: unknown;
      r?: unknown;
    };
    const nombre = cleanText(data.n, 40);
    const repite = cleanText(data.r, 80);
    if (!nombre || !isRepite(repite)) return null;
    return { nombre, repite };
  } catch {
    return null;
  }
}

/** URL de WhatsApp para la gracias sin JS. */
export function thanksWhatsappUrl(data: { nombre: string; repite: string } | null): string {
  const text = data
    ? whatsappMessage(data.nombre, data.repite)
    : 'Hola Lorena, acabo de rellenar el formulario de tu web y quiero ver el taller gratuito.';
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
}
