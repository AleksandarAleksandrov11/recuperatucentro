/**
 * Reglas del formulario. Se comparten entre el navegador (src/scripts/form.ts) y la API
 * (src/pages/api/lead.ts), para que los dos validen exactamente lo mismo.
 */

/** Paso 1: ¿Qué es lo que más se repite en tu vida? (el texto es el valor) */
export const REPITE_OPCIONES = [
  'Repito la historia de mi madre o de mi familia',
  'Elijo siempre el mismo tipo de pareja',
  'Reacciono con mis hijos o mi pareja como no quiero',
  'Me cuesta poner límites sin culpa',
  'Me he perdido entre mis roles de madre, pareja e hija',
  'Otra cosa',
] as const;

/** Opción del paso 1 que abre un campo de texto para contarlo con sus palabras. */
export const REPITE_OTRA = 'Otra cosa';

/** Paso 2: ¿Lo has visto antes en tu madre, tu padre o tus abuelos? */
export const ORIGEN_OPCIONES = [
  'Sí, lo veo claramente en mi familia',
  'Creo que sí, pero no sé de dónde viene',
  'No lo sé, nunca lo he mirado',
] as const;

/** Paso 3: ¿Has intentado cambiarlo antes? */
export const TERAPIA_OPCIONES = [
  'Sí, varios, y sigo repitiendo lo mismo',
  'Sí, alguno',
  'No, sería mi primer proceso',
] as const;

export type Repite = (typeof REPITE_OPCIONES)[number];
export type Origen = (typeof ORIGEN_OPCIONES)[number];
export type Terapia = (typeof TERAPIA_OPCIONES)[number];

/** Nombre de cada paso para los eventos (FormStep step_name y form_step). */
export const STEP_NAMES = ['repite', 'origen', 'terapia', 'nombre', 'whatsapp'] as const;
export type StepName = (typeof STEP_NAMES)[number];

/**
 * Prefijos del selector: los países hispanohablantes y los más comunes entre las personas que
 * llegan desde España. La etiqueta corta cabe en un móvil de 320 px.
 */
export const PREFIJOS = [
  { code: '+34', label: 'ES +34', pais: 'España' },
  { code: '+52', label: 'MX +52', pais: 'México' },
  { code: '+54', label: 'AR +54', pais: 'Argentina' },
  { code: '+57', label: 'CO +57', pais: 'Colombia' },
  { code: '+56', label: 'CL +56', pais: 'Chile' },
  { code: '+51', label: 'PE +51', pais: 'Perú' },
  { code: '+58', label: 'VE +58', pais: 'Venezuela' },
  { code: '+593', label: 'EC +593', pais: 'Ecuador' },
  { code: '+598', label: 'UY +598', pais: 'Uruguay' },
  { code: '+595', label: 'PY +595', pais: 'Paraguay' },
  { code: '+591', label: 'BO +591', pais: 'Bolivia' },
  { code: '+506', label: 'CR +506', pais: 'Costa Rica' },
  { code: '+507', label: 'PA +507', pais: 'Panamá' },
  { code: '+502', label: 'GT +502', pais: 'Guatemala' },
  { code: '+503', label: 'SV +503', pais: 'El Salvador' },
  { code: '+504', label: 'HN +504', pais: 'Honduras' },
  { code: '+505', label: 'NI +505', pais: 'Nicaragua' },
  { code: '+53', label: 'CU +53', pais: 'Cuba' },
  { code: '+1', label: 'US +1', pais: 'Estados Unidos, Puerto Rico o República Dominicana' },
  { code: '+376', label: 'AD +376', pais: 'Andorra' },
  { code: '+351', label: 'PT +351', pais: 'Portugal' },
  { code: '+33', label: 'FR +33', pais: 'Francia' },
  { code: '+39', label: 'IT +39', pais: 'Italia' },
  { code: '+49', label: 'DE +49', pais: 'Alemania' },
  { code: '+44', label: 'GB +44', pais: 'Reino Unido' },
  { code: '+41', label: 'CH +41', pais: 'Suiza' },
  { code: '+32', label: 'BE +32', pais: 'Bélgica' },
  { code: '+31', label: 'NL +31', pais: 'Países Bajos' },
] as const;

export const LIMITS = {
  nombreMin: 2,
  nombreMax: 40,
  /** Texto libre de «Otra cosa» (opcional). */
  repiteOtroMax: 300,
  /** Tiempo mínimo entre que se empieza y se envía (antispam). */
  minFillMs: 3000,
} as const;

export const MESSAGES = {
  repite: 'Elige la opción que más se parezca a lo que vives.',
  origen: 'Elige la respuesta que más se acerque.',
  terapia: 'Elige una opción para seguir.',
  nombre: 'Escribe tu nombre para que sepa cómo llamarte.',
  telefono:
    'Revisa el número: un móvil español tiene 9 cifras y empieza por 6 o 7. Si es de otro país, cambia el prefijo.',
  telefonoIntl: 'Revisa el número: parece demasiado corto o demasiado largo para ese prefijo.',
  consentimiento: 'Para poder escribirte necesito que aceptes la política de privacidad.',
  envio:
    'No se ha podido enviar. Revisa tu conexión y vuelve a intentarlo: lo que has escrito sigue aquí.',
  envioSinJs: 'No se ha podido enviar. Vuelve a intentarlo, por favor.',
} as const;

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const isRepite = (value: unknown): value is Repite =>
  typeof value === 'string' && (REPITE_OPCIONES as readonly string[]).includes(value);

export const isOrigen = (value: unknown): value is Origen =>
  typeof value === 'string' && (ORIGEN_OPCIONES as readonly string[]).includes(value);

export const isTerapia = (value: unknown): value is Terapia =>
  typeof value === 'string' && (TERAPIA_OPCIONES as readonly string[]).includes(value);

/** Quita caracteres de control y espacios de más. */
export const cleanText = (value: unknown, max = 1000): string =>
  String(value ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

/** Nombre: de 2 a 40 caracteres, con al menos una letra y sin cifras ni símbolos raros. */
export const validateNombre = (value: string): boolean => {
  const v = value.trim();
  if (v.length < LIMITS.nombreMin || v.length > LIMITS.nombreMax) return false;
  if (!/\p{L}/u.test(v)) return false;
  return /^[\p{L}\p{M}' .-]+$/u.test(v);
};

/** Móvil español: 6 o 7 y ocho cifras más. */
const SPANISH_MOBILE = /^[67]\d{8}$/;

/**
 * Normaliza un teléfono a E.164 (+34612345678).
 * - Con prefijo +34: móvil español (6/7 + 8 cifras).
 * - Con otro prefijo: el número completo debe tener de 8 a 15 cifras y el nacional al menos 6.
 * - Si el número ya viene con "+" o "00", se usa ese prefijo.
 * Devuelve null si no es válido.
 */
export function normalizePhone(rawNumber: string, rawPrefix = '+34'): string | null {
  let number = String(rawNumber ?? '').replace(/[\s\-.()/]/g, '');
  if (number.startsWith('00')) number = `+${number.slice(2)}`;

  if (number.startsWith('+')) {
    const digits = number.slice(1);
    if (!/^\d{8,15}$/.test(digits)) return null;
    if (digits.startsWith('34')) return SPANISH_MOBILE.test(digits.slice(2)) ? `+${digits}` : null;
    return `+${digits}`;
  }

  if (!/^\d+$/.test(number)) return null;
  const prefix = String(rawPrefix ?? '').replace(/[^\d]/g, '') || '34';
  if (!/^\d{1,4}$/.test(prefix)) return null;

  if (prefix === '34') {
    // Pegado sin "+" pero con el 34 delante (34612345678).
    if (number.length === 11 && number.startsWith('34')) number = number.slice(2);
    return SPANISH_MOBILE.test(number) ? `+34${number}` : null;
  }
  // Algunos países escriben un 0 delante del número nacional: WhatsApp no lo usa.
  number = number.replace(/^0+/, '');
  const full = `${prefix}${number}`;
  return number.length >= 6 && /^\d{8,15}$/.test(full) ? `+${full}` : null;
}

/** Móvil español en grupos legibles (+34 612 345 678). */
export function formatPhone(e164: string): string {
  const m = e164.match(/^\+34(\d{3})(\d{3})(\d{3})$/);
  return m ? `+34 ${m[1]} ${m[2]} ${m[3]}` : e164;
}

/** Enmascara un teléfono para los logs: +34******678 */
export const maskPhone = (phone: string): string =>
  phone.length > 6
    ? `${phone.slice(0, 3)}${'*'.repeat(phone.length - 6)}${phone.slice(-3)}`
    : '***';

export const TRACKING_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'fbclid',
] as const;
export type TrackingKey = (typeof TRACKING_KEYS)[number];

export type Device = 'mobile' | 'tablet' | 'desktop' | '';

/** Lo que el navegador envía a /api/lead. */
export type LeadPayload = {
  repite: Repite;
  /** Lo que cuenta con sus palabras si elige «Otra cosa» (opcional, vacío en otro caso). */
  repite_otro: string;
  origen: Origen;
  terapia: Terapia;
  nombre: string;
  telefono: string;
  prefijo: string;
  privacidad: boolean;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  utm_term: string;
  /** Solo para formar el fbc de la API de conversiones. Nunca va a la hoja. */
  fbclid: string;
  landing_url: string;
  device: Device;
  event_id: string;
  /** Honeypot: siempre vacío en un envío real. */
  website: string;
  started_at: number | null;
  submitted_at: number | null;
};

/** Texto libre de «Otra cosa»: solo cuenta con esa opción; limpio y recortado. */
export const repiteOtro = (repite: unknown, otro: unknown): string =>
  repite === REPITE_OTRA ? cleanText(otro, LIMITS.repiteOtroMax) : '';

/** Mensaje de WhatsApp que se abre tras enviar el formulario. */
export const whatsappMessage = (nombre: string, repite: string, otro = ''): string => {
  const lo = otro ? otro.replace(/[.\s]+$/, '') : repite;
  return `Hola Lorena, soy ${nombre}. Acabo de rellenar el formulario de tu web y quiero ver el taller gratuito. Lo que más se repite en mi vida: ${lo}.`;
};
