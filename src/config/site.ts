/**
 * Configuración central de la landing. Todo lo que se puede editar sin tocar el diseño está aquí:
 * dominio, píxel, WhatsApp, datos legales, taller de regalo y plazo de respuesta.
 *
 * Los valores PENDIENTE_... son datos que aún no tenemos (ver PENDIENTES.md). La web funciona igual
 * mientras tanto: sin ID de píxel no se carga nada de Meta.
 */

const env = import.meta.env;

/** Variable de entorno con valor por defecto (una variable vacía también usa el valor por defecto). */
const fromEnv = (value: unknown, fallback: string): string => {
  const text = typeof value === 'string' ? value.trim() : '';
  return text || fallback;
};

/** true si el valor sigue siendo un dato pendiente. */
export const isPending = (value: string): boolean => !value || value.startsWith('PENDIENTE_');

export const SITE = {
  /** Dominio canónico, con www (el dominio sin www redirige aquí). En Vercel se fija con SITE_URL. */
  url: fromEnv(env.SITE_URL, 'https://www.recuperatucentro.com').replace(/\/+$/, ''),
  name: 'Recupera tu Centro',
  /** true = la web pide no aparecer en buscadores (meta robots noindex y sin sitemap). */
  noindex: false,

  /**
   * ID del Meta Pixel. Se puede poner aquí o en la variable PUBLIC_META_PIXEL_ID de Vercel.
   * Mientras sea PENDIENTE_PIXEL_ID no se carga nada de Meta.
   */
  metaPixelId: fromEnv(env.PUBLIC_META_PIXEL_ID, 'PENDIENTE_PIXEL_ID'),

  /**
   * WhatsApp de Lorena (solo cifras, con prefijo de país). Solo se usa en el JavaScript que abre
   * WhatsApp después de enviar el formulario, y como texto no clicable en la gracias.
   */
  whatsapp: '34661864120',
  /** El mismo número tal y como se muestra (texto normal, nunca un enlace). */
  whatsappVisible: '+34 661 86 41 20',

  /** Plazo de respuesta que se promete en la web. PENDIENTE de confirmar con Aleks. */
  plazoRespuesta: 'normalmente en menos de 24 horas',

  /**
   * Taller de 7 minutos que se regala al enviar el formulario (gratis por tiempo limitado).
   * Lorena manda el acceso por WhatsApp. Si se quiere enlazar el vídeo en la gracias, poner aquí su
   * URL (PENDIENTES.md).
   */
  taller: {
    nombre: 'Cómo dejar de repetir los mismos patrones en el amor',
    duracion: '7 minutos',
    url: 'PENDIENTE_TALLER_URL',
  },

  /** Modalidad de las sesiones. PENDIENTE de confirmar con Aleks (online, presencial o ambas). */
  modalidad: 'PENDIENTE_MODALIDAD',

  legal: {
    /** Nombre comercial que se usa en la web (footer, formulario). */
    titular: 'Lorena Ibáñez',
    /** Nombre completo para los textos legales. */
    titularCompleto: 'Lorena Ibáñez Lacalle',
    nombreComercial: 'Recupera tu Centro',
    nif: '44634658F',
    domicilio: 'Calle Iturchipia, 17, 31250 Oteiza (Navarra)',
    /** Solo como texto en los legales (nunca un enlace mailto). */
    email: 'recuperatucentro@gmail.com',
    actividad: 'Acompañamiento personal en patrones familiares',
    ultimaActualizacion: '1 de diciembre de 2026',
  },
} as const;

export const SEO = {
  title: 'Deja de repetir los patrones de tu familia · Lorena Ibáñez',
  description:
    'Lo que se repite en tu vida tiene un origen en tu historia familiar. Descubre qué patrón heredado estás repitiendo y llévate gratis mi taller de 7 minutos.',
} as const;

/** Texto visible de un dato legal pendiente (en las páginas legales). */
export const legalValue = (value: string, label: string): string =>
  isPending(value) ? `[${label} pendiente]` : value;
