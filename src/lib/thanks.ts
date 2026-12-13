/**
 * Gracias del formulario sin JS: /api/lead guarda en una cookie corta (10 min, solo para /gracias,
 * HttpOnly) el nombre y la respuesta del paso 1 (con su texto si eligió «Otra cosa»), para que /gracias abra WhatsApp con el mensaje
 * escrito. Solo servidor.
 */
import { cleanText, isRepite, repiteOtro, whatsappMessage } from './lead';
import { SITE } from '../config/site';

export const THANKS_COOKIE = 'rtc_gracias';

type Thanks = { nombre: string; repite: string; otro: string };

export function encodeThanks(nombre: string, repite: string, otro = ''): string {
  return Buffer.from(JSON.stringify({ n: nombre, r: repite, o: otro }), 'utf8').toString(
    'base64url',
  );
}

export function decodeThanks(value: string): Thanks | null {
  try {
    const data = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as {
      n?: unknown;
      r?: unknown;
      o?: unknown;
    };
    const nombre = cleanText(data.n, 40);
    const repite = cleanText(data.r, 80);
    if (!nombre || !isRepite(repite)) return null;
    return { nombre, repite, otro: repiteOtro(repite, data.o) };
  } catch {
    return null;
  }
}

/** URL de WhatsApp para la gracias sin JS. */
export function thanksWhatsappUrl(data: Thanks | null): string {
  const text = data
    ? whatsappMessage(data.nombre, data.repite, data.otro)
    : 'Hola Lorena, acabo de rellenar el formulario de tu web y quiero ver el taller gratuito.';
  return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
}
