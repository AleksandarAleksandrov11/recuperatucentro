/**
 * POST /api/lead (función de Vercel).
 * - Acepta JSON (formulario con JS) o application/x-www-form-urlencoded (formulario sin JS).
 * - Valida en el servidor lo mismo que el navegador (src/lib/lead.ts) y limpia los textos.
 * - Antispam: honeypot relleno o envío en menos de 3 s → responde ok sin guardar nada.
 * - Reenvía al Apps Script (GOOGLE_SCRIPT_URL) con el secreto LEAD_SECRET. La URL y el secreto
 *   nunca llegan al navegador. El cuerpo que recibe el Apps Script es appsScriptBody(): sin IDs de
 *   Meta (request_id es el identificador de la solicitud, solo para no guardarla dos veces; el
 *   Apps Script no lo escribe en la hoja).
 * - Idempotencia: la misma solicitud (event_id) solo se guarda una vez (aquí en memoria y en el
 *   Apps Script con CacheService). Un reintento recibe ok sin duplicar la fila.
 * - Sin GOOGLE_SCRIPT_URL o sin LEAD_SECRET (o con LEAD_MOCK=1): responde bien a la usuaria y deja
 *   un aviso claro en los logs de Vercel (el lead NO se guarda).
 * - API de conversiones: con JS, la respuesta lleva `sig` y el navegador llama a /api/lead-capi;
 *   sin JS, el Lead sale desde aquí antes de redirigir a /gracias (como mucho 4 s).
 * Los logs no llevan datos personales (salvo el modo mock, con el teléfono enmascarado).
 */
import type { APIRoute } from 'astro';
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { GOOGLE_SCRIPT_URL, LEAD_MOCK, LEAD_SECRET } from 'astro:env/server';
import {
  LIMITS,
  MESSAGES,
  UUID_RE,
  cleanText,
  isOrigen,
  isRepite,
  isTerapia,
  maskPhone,
  normalizePhone,
  repiteOtro,
  validateNombre,
  type Origen,
  type Repite,
  type Terapia,
} from '../../lib/lead';
import { firstTime, sendLeadEvent, signLead } from '../../lib/capi';
import { json, sameOrigin } from '../../lib/http';
import { encodeThanks, THANKS_COOKIE } from '../../lib/thanks';

export const prerender = false;

const MAX_BODY_BYTES = 16 * 1024;
const GOOGLE_TIMEOUT_MS = 12000;
const SAVED_TTL_MS = 30 * 60 * 1000;

type Raw = Record<string, unknown>;

export type Lead = {
  nombre: string;
  telefono: string;
  repite: Repite;
  /** Lo que cuenta con sus palabras si elige «Otra cosa» (puede ir vacío). */
  repite_otro: string;
  origen: Origen;
  terapia: Terapia;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  utm_term: string;
  device: string;
  landing_url: string;
  /** Solo para la API de conversiones: nunca va al Apps Script. */
  fbclid: string;
  event_id: string;
};

const redirect = (location: string, headers: Record<string, string> = {}) =>
  new Response(null, {
    status: 303,
    headers: { location, 'cache-control': 'no-store', ...headers },
  });

const truthy = (v: unknown) => v === true || v === 'true' || v === '1' || v === 'on' || v === 1;

async function readBody(request: Request, isJson: boolean): Promise<Raw | null> {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return null;
  if (isJson) {
    const data: unknown = JSON.parse(text);
    return data && typeof data === 'object' && !Array.isArray(data) ? (data as Raw) : null;
  }
  return Object.fromEntries(new URLSearchParams(text).entries());
}

/** true = envío demasiado rápido (bot). Sin JS no se puede medir. */
function tooFast(raw: Raw, isJson: boolean): boolean {
  const started = Number(raw.started_at);
  const submitted = Number(raw.submitted_at);
  if (!(Number.isFinite(started) && started > 0)) return isJson;
  const end = Number.isFinite(submitted) && submitted > 0 ? submitted : Date.now();
  return end - started < LIMITS.minFillMs;
}

export function buildLead(raw: Raw): { lead?: Lead; fields: string[] } {
  const fields: string[] = [];
  const repite = cleanText(raw.repite, 80);
  const origen = cleanText(raw.origen, 80);
  const terapia = cleanText(raw.terapia, 80);
  const nombre = cleanText(raw.nombre, LIMITS.nombreMax + 1);
  const telefono = normalizePhone(cleanText(raw.telefono, 30), cleanText(raw.prefijo, 6) || '+34');

  if (!isRepite(repite)) fields.push('repite');
  if (!isOrigen(origen)) fields.push('origen');
  if (!isTerapia(terapia)) fields.push('terapia');
  if (!validateNombre(nombre)) fields.push('nombre');
  if (!telefono) fields.push('telefono');
  if (!truthy(raw.privacidad)) fields.push('privacidad');
  if (fields.length || !telefono || !isRepite(repite) || !isOrigen(origen) || !isTerapia(terapia))
    return { fields };

  let landing = cleanText(raw.landing_url, 300);
  try {
    const u = new URL(landing);
    landing = `${u.origin}${u.pathname}`; // sin parámetros
  } catch {
    landing = '';
  }
  const device = cleanText(raw.device, 10);
  const eventId = cleanText(raw.event_id, 36);

  return {
    fields,
    lead: {
      nombre,
      telefono,
      repite,
      repite_otro: repiteOtro(repite, raw.repite_otro),
      origen,
      terapia,
      utm_source: cleanText(raw.utm_source, 200),
      utm_medium: cleanText(raw.utm_medium, 200),
      utm_campaign: cleanText(raw.utm_campaign, 200),
      utm_content: cleanText(raw.utm_content, 200),
      utm_term: cleanText(raw.utm_term, 200),
      device: ['mobile', 'tablet', 'desktop'].includes(device) ? device : '',
      landing_url: landing,
      fbclid: cleanText(raw.fbclid, 500),
      event_id: UUID_RE.test(eventId) ? eventId : crypto.randomUUID(),
    },
  };
}

/**
 * Cuerpo que recibe el Apps Script. No cambiar sin cambiar apps-script/Code.gs (lo comprueban los
 * tests y npm run qa:sheets). Sin fbclid, fbc, fbp ni ningún otro ID de Meta.
 */
export const appsScriptBody = (lead: Lead, secret: string | undefined) => ({
  secret: secret ?? '',
  request_id: lead.event_id,
  nombre: lead.nombre,
  telefono: lead.telefono,
  repite: lead.repite,
  repite_otro: lead.repite_otro,
  origen: lead.origen,
  terapia: lead.terapia,
  utm_source: lead.utm_source,
  utm_medium: lead.utm_medium,
  utm_campaign: lead.utm_campaign,
  utm_content: lead.utm_content,
  utm_term: lead.utm_term,
});

const saved = new Map<string, number>();
const alreadySaved = (id: string) => {
  const now = Date.now();
  for (const [k, exp] of saved) if (exp < now) saved.delete(k);
  return saved.has(id);
};

async function sendToGoogle(lead: Lead): Promise<boolean> {
  try {
    // Apps Script responde 302 a script.googleusercontent.com: es normal y se sigue.
    const res = await fetch(GOOGLE_SCRIPT_URL as string, {
      method: 'POST',
      headers: { 'content-type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(appsScriptBody(lead, LEAD_SECRET)),
      redirect: 'follow',
      signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (!res.ok || !data?.ok) {
      console.error('[lead] El Apps Script no confirmó el guardado', res.status, data?.error ?? '');
      return false;
    }
    return true;
  } catch (error) {
    console.error(
      '[lead] Error al contactar con el Apps Script',
      error instanceof Error ? error.name : 'error',
    );
    return false;
  }
}

async function mockSave(lead: Lead, reason: string): Promise<void> {
  if (reason !== 'LEAD_MOCK') {
    console.error(
      `[lead] AVISO: falta ${reason} en las variables de entorno de Vercel. Este lead NO se ha guardado en la hoja. Configúralo y vuelve a desplegar (ver README).`,
    );
  }
  console.info('[lead:mock]', JSON.stringify({ ...lead, telefono: maskPhone(lead.telefono) }));
  // Solo para el QA local: guarda el cuerpo que recibiría el Apps Script (secreto tapado).
  const file = process.env.LEAD_MOCK_FILE;
  if (file) {
    const body = { ...appsScriptBody(lead, LEAD_SECRET), secret: LEAD_SECRET ? '[oculto]' : '' };
    await mkdir(dirname(file), { recursive: true });
    await appendFile(file, `${JSON.stringify(body)}\n`, 'utf8');
  }
}

function capiFromForm(lead: Lead, request: Request) {
  let fbclid = lead.fbclid;
  let source = lead.landing_url;
  try {
    const ref = new URL(request.headers.get('referer') ?? '');
    fbclid ||= ref.searchParams.get('fbclid') ?? '';
    source ||= `${ref.origin}${ref.pathname}`;
  } catch {
    // sin Referer
  }
  return {
    event_id: lead.event_id,
    nombre: lead.nombre,
    telefono: lead.telefono,
    fbclid,
    event_source_url: source,
    consent_marketing: false, // sin JS no hay banner de cookies
  };
}

export const POST: APIRoute = async ({ request }) => {
  const contentType = request.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const isForm = contentType.includes('application/x-www-form-urlencoded');

  const fail = (status: number, error: string, extra: Record<string, unknown> = {}) =>
    isJson ? json({ ok: false, error, ...extra }, status) : redirect('/?error=1#formulario');

  if (!isJson && !isForm) return json({ ok: false, error: 'unsupported_media_type' }, 415);
  if (!sameOrigin(request)) return fail(403, 'forbidden_origin');
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
    return fail(413, 'payload_too_large');
  }

  let raw: Raw | null;
  try {
    raw = await readBody(request, isJson);
  } catch {
    return fail(400, 'invalid_body');
  }
  if (!raw) return fail(400, 'invalid_body');

  // Antispam: ok sin guardar nada, sin `saved` y sin firma: el navegador no lanza el Lead.
  if (cleanText(raw.website, 200) !== '' || tooFast(raw, isJson)) {
    return isJson ? json({ ok: true }) : redirect('/gracias');
  }

  const { lead, fields } = buildLead(raw);
  if (!lead) {
    return fail(422, 'validation', {
      fields,
      message: fields.includes('telefono') ? MESSAGES.telefono : undefined,
    });
  }

  if (!alreadySaved(lead.event_id)) {
    const missing = !GOOGLE_SCRIPT_URL ? 'GOOGLE_SCRIPT_URL' : !LEAD_SECRET ? 'LEAD_SECRET' : '';
    const mock = LEAD_MOCK === '1' || LEAD_MOCK === 'true' ? 'LEAD_MOCK' : missing;
    const ok = mock ? await mockSave(lead, mock).then(() => true) : await sendToGoogle(lead);
    if (!ok) return fail(502, 'upstream');
    saved.set(lead.event_id, Date.now() + SAVED_TTL_MS);
  }

  if (isJson) {
    const sig = signLead(lead.event_id, lead.telefono);
    return json(sig ? { ok: true, saved: true, sig } : { ok: true, saved: true });
  }

  // Sin JS: Lead de la API de conversiones aquí mismo y gracias, que abre WhatsApp sola.
  if (firstTime(lead.event_id)) await sendLeadEvent(capiFromForm(lead, request), request);
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return redirect('/gracias', {
    'set-cookie': `${THANKS_COOKIE}=${encodeThanks(lead.nombre, lead.repite, lead.repite_otro)}; Max-Age=600; Path=/gracias; HttpOnly; SameSite=Lax${secure}`,
  });
};

export const ALL: APIRoute = () =>
  new Response(JSON.stringify({ ok: false, error: 'method_not_allowed' }), {
    status: 405,
    headers: { allow: 'POST', 'content-type': 'application/json; charset=utf-8' },
  });
