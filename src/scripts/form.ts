/**
 * Formulario: una pregunta por pantalla, como mejora del <form> nativo (que sin JS envía a
 * /api/lead y lleva a /gracias).
 *
 * Al enviar, en este orden:
 *  1. /api/lead responde ok (el Apps Script ha guardado el lead).
 *  2. Lead del píxel (con consentimiento e ID, con su eventID) y Lead de la API de conversiones
 *     (/api/lead-capi, sendBeacon o fetch keepalive) con el mismo event_id. Evento `lead` de Vercel.
 *  3. Gracias dentro de la tarjeta.
 *  4. A los 700 ms: Contact del píxel, `whatsapp_auto` y WhatsApp en la misma pestaña con el
 *     mensaje escrito (location.assign, nunca window.open).
 * Si el envío falla, se conserva todo, se puede reintentar y el lead queda pendiente en
 * localStorage para reintentarlo en la siguiente visita. Ningún lead se pierde.
 *
 * «Otra cosa» en el paso 1 no avanza sola: abre un campo de texto (opcional) para contarlo con sus
 * palabras y se sigue con «Continuar». Ese texto va a la hoja y al mensaje de WhatsApp, nunca a Meta.
 *
 * Eventos (Meta solo con consentimiento): ViewContent la primera vez que el formulario entra en
 * pantalla, FormStart al primer toque del paso 1, FormStep {step, step_name} al completar cada
 * paso (una vez por sesión). Vercel: form_step, form_submit, form_error, lead, whatsapp_auto.
 */
import {
  LIMITS,
  MESSAGES,
  REPITE_OTRA,
  STEP_NAMES,
  isRepite,
  isOrigen,
  isTerapia,
  normalizePhone,
  repiteOtro,
  validateNombre,
  whatsappMessage,
  type Device,
  type LeadPayload,
} from '../lib/lead';
import { SITE } from '../config/site';
import { getAttribution } from './utm';
import { hasMarketingConsent } from './consent';
import { isPixelActive, track as pixelTrack, trackLead } from './pixel';
import { trackEvent } from './tracking';
import { beacon, getFbc, readCookie, sendVisit, uuidv4, viewContentId } from './meta-events';

const AUTO_ADVANCE_MS = 260;
const LEAVE_MS = 280;
/** Tiempo entre el Lead y la apertura de WhatsApp (para que salgan las peticiones a Meta). */
const WA_DELAY_MS = 700;
const PLAN_B_MS = 2500;
const REQUEST_TIMEOUT_MS = 15000;
const PROGRESS_KEY = 'rtc_form';
const PENDING_KEY = 'rtc_pending_leads';
const SUBMIT_LABEL = 'Enviar y hablar con Lorena';

type Field = 'repite' | 'origen' | 'terapia' | 'nombre' | 'telefono' | 'privacidad';
type LeadResponse = {
  ok?: boolean;
  saved?: boolean;
  error?: string;
  sig?: string;
  fields?: string[];
};

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function detectDevice(): Device {
  const ua = navigator.userAgent;
  if (/iPad|Tablet/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
    return 'tablet';
  }
  if (/Android/i.test(ua) && !/Mobile/i.test(ua)) return 'tablet';
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'mobile';
  return window.innerWidth < 768 ? 'mobile' : 'desktop';
}

/** Evento de Meta una vez por sesión, solo si el píxel está activo en ese momento. */
function pixelOnce(key: string, send: () => void): void {
  if (!isPixelActive()) return;
  try {
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, '1');
  } catch {
    // sin sessionStorage: se envía igualmente
  }
  send();
}

function sessionOnce(key: string): boolean {
  try {
    if (window.sessionStorage.getItem(key)) return false;
    window.sessionStorage.setItem(key, '1');
  } catch {
    // sin sessionStorage
  }
  return true;
}

// ---------- Leads pendientes (envío fallido) ----------

function readPending(): LeadPayload[] {
  try {
    const list: unknown = JSON.parse(window.localStorage.getItem(PENDING_KEY) || '[]');
    return Array.isArray(list) ? (list as LeadPayload[]).slice(-5) : [];
  } catch {
    return [];
  }
}

function writePending(list: LeadPayload[]): void {
  try {
    const unique = [...new Map(list.map((p) => [p.event_id, p])).values()].slice(-5);
    if (unique.length) window.localStorage.setItem(PENDING_KEY, JSON.stringify(unique));
    else window.localStorage.removeItem(PENDING_KEY);
  } catch {
    // almacenamiento bloqueado
  }
}

const addPending = (p: LeadPayload) => writePending([...readPending(), p]);
const removePending = (eventId: string) =>
  writePending(readPending().filter((p) => p.event_id !== eventId));

class ValidationError extends Error {
  constructor(public fields: string[]) {
    super('validation');
  }
}

async function postLead(payload: LeadPayload): Promise<LeadResponse> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch('/api/lead', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
      credentials: 'same-origin',
    });
    const data = (await res.json().catch(() => null)) as LeadResponse | null;
    if (res.status === 422) throw new ValidationError(data?.fields ?? []);
    if (!res.ok || !data?.ok) throw new Error(data?.error ?? `http_${res.status}`);
    return data;
  } finally {
    window.clearTimeout(timer);
  }
}

/** Lead para la API de conversiones (/api/lead-capi), sin esperar respuesta. */
function sendCapiLead(payload: LeadPayload, sig: string | undefined): void {
  if (!sig) return; // servidor sin secreto: no hay Lead de servidor
  const attribution = getAttribution();
  beacon('/api/lead-capi', {
    event_id: payload.event_id,
    nombre: payload.nombre,
    telefono: payload.telefono,
    fbc: getFbc(),
    fbp: hasMarketingConsent() ? readCookie('_fbp') : '',
    fbclid: attribution.fbclid,
    fbclid_ts: attribution.fbclid_ts || null,
    event_source_url: payload.landing_url,
    consent_marketing: hasMarketingConsent(),
    sig,
  });
}

/** Reintenta en segundo plano los leads que no se pudieron enviar en una visita anterior. */
async function retryPending(): Promise<void> {
  for (const payload of readPending()) {
    try {
      const data = await postLead({ ...payload, submitted_at: Date.now() });
      removePending(payload.event_id);
      // El Lead cuenta igual (una sola vez por event_id), aunque ya no se abre WhatsApp.
      trackEvent('lead', { retry: true });
      if (data.saved === true && !payload.website) {
        trackLead(payload.event_id);
        sendCapiLead(payload, data.sig);
      }
    } catch (error) {
      if (error instanceof ValidationError) removePending(payload.event_id);
    }
  }
}

function init(root: HTMLElement, form: HTMLFormElement): void {
  const steps = [...form.querySelectorAll<HTMLFieldSetElement>('fieldset[data-step]')];
  const total = steps.length;
  const progress = root.querySelector<HTMLElement>('[data-progreso]');
  const progressText = root.querySelector<HTMLElement>('[data-progreso-texto]');
  const progressFill = root.querySelector<HTMLElement>('[data-progreso-relleno]');
  const live = root.querySelector<HTMLElement>('[data-live]');
  const notice = root.querySelector<HTMLElement>('[data-form-notice]');
  const formError = form.querySelector<HTMLElement>('[data-form-error]');
  const backBtn = form.querySelector<HTMLButtonElement>('[data-atras]');
  const nextBtn = form.querySelector<HTMLButtonElement>('[data-siguiente]');
  const submitBtn = form.querySelector<HTMLButtonElement>('[data-enviar]');
  const submitText = form.querySelector<HTMLElement>('[data-enviar-texto]');
  const regalo = form.querySelector<HTMLElement>('[data-regalo]');
  const otro = form.querySelector<HTMLTextAreaElement>('#repite-otro');
  const nombre = form.querySelector<HTMLInputElement>('#nombre');
  const telefono = form.querySelector<HTMLInputElement>('#telefono');
  const prefijo = form.querySelector<HTMLSelectElement>('#prefijo');
  const privacidad = form.querySelector<HTMLInputElement>('#privacidad');
  const honeypot = form.querySelector<HTMLInputElement>('#website');
  const done = root.querySelector<HTMLElement>('[data-gracias]');
  const doneTitle = root.querySelector<HTMLElement>('[data-gracias-titulo]');
  const planB = root.querySelector<HTMLElement>('[data-gracias-planb]');

  let current = 1;
  let startedAt = Date.now();
  let eventId = uuidv4();
  let submitting = false;
  let sent = false;
  let arrowNav = false;
  let advanceTimer = 0;
  let leaveTimer = 0;
  let heightTimer = 0;
  const completed = new Set<number>();
  const errorsSent = new Set<string>();

  const radioValue = (name: string): string =>
    form.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)?.value ?? '';

  // ---------- Errores ----------
  const isChoice = (key: Field): boolean =>
    key === 'repite' || key === 'origen' || key === 'terapia';

  const fieldEl = (key: Field): HTMLElement | null =>
    isChoice(key)
      ? form.querySelector<HTMLElement>(`[data-opciones="${key}"]`)
      : key === 'nombre'
        ? nombre
        : key === 'telefono'
          ? telefono
          : privacidad;

  function setError(key: Field, message: string | null): void {
    const box = form.querySelector<HTMLElement>(`[data-error="${key}"]`);
    if (box) {
      if (message) box.textContent = message;
      box.hidden = !message;
    }
    const el = fieldEl(key);
    if (el) {
      if (message) el.setAttribute('aria-invalid', 'true');
      else el.removeAttribute('aria-invalid');
    }
    if (message && live) live.textContent = message;
  }

  function phoneMessage(): string {
    return (prefijo?.value ?? '+34') === '+34' && !/^\s*(\+|00)/.test(telefono?.value ?? '')
      ? MESSAGES.telefono
      : MESSAGES.telefonoIntl;
  }

  function validateStep(step: number, show: boolean): Field | null {
    if (step === 1) {
      const ok = isRepite(radioValue('repite'));
      if (show) setError('repite', ok ? null : MESSAGES.repite);
      return ok ? null : 'repite';
    }
    if (step === 2) {
      const ok = isOrigen(radioValue('origen'));
      if (show) setError('origen', ok ? null : MESSAGES.origen);
      return ok ? null : 'origen';
    }
    if (step === 3) {
      const ok = isTerapia(radioValue('terapia'));
      if (show) setError('terapia', ok ? null : MESSAGES.terapia);
      return ok ? null : 'terapia';
    }
    if (step === 4) {
      const ok = validateNombre(nombre?.value ?? '');
      if (show) setError('nombre', ok ? null : MESSAGES.nombre);
      return ok ? null : 'nombre';
    }
    const phoneOk = normalizePhone(telefono?.value ?? '', prefijo?.value ?? '+34') !== null;
    const consentOk = privacidad?.checked === true;
    if (show) {
      setError('telefono', phoneOk ? null : phoneMessage());
      setError('privacidad', consentOk ? null : MESSAGES.consentimiento);
    }
    return !phoneOk ? 'telefono' : !consentOk ? 'privacidad' : null;
  }

  function focusField(key: Field): void {
    if (isChoice(key)) {
      const input =
        form.querySelector<HTMLInputElement>(`input[name="${key}"]:checked`) ??
        form.querySelector<HTMLInputElement>(`input[name="${key}"]`);
      input?.focus();
      return;
    }
    fieldEl(key)?.focus();
  }

  function reportError(step: number, field: string, reason?: string): void {
    const key = `${step}:${field}:${reason ?? ''}`;
    if (errorsSent.has(key)) return;
    errorsSent.add(key);
    trackEvent('form_error', reason ? { step, field, reason } : { step, field });
  }

  // ---------- Progreso guardado (sessionStorage) ----------
  function saveProgress(): void {
    if (sent) return;
    try {
      window.sessionStorage.setItem(
        PROGRESS_KEY,
        JSON.stringify({
          repite: radioValue('repite'),
          repite_otro: otro?.value ?? '',
          origen: radioValue('origen'),
          terapia: radioValue('terapia'),
          nombre: nombre?.value ?? '',
          prefijo: prefijo?.value ?? '+34',
          telefono: telefono?.value ?? '',
          step: current,
          event_id: eventId,
          started_at: startedAt,
        }),
      );
    } catch {
      // sin sessionStorage
    }
  }

  function clearProgress(): void {
    try {
      window.sessionStorage.removeItem(PROGRESS_KEY);
    } catch {
      // nada
    }
  }

  function restoreProgress(): number {
    try {
      const raw = window.sessionStorage.getItem(PROGRESS_KEY);
      if (!raw) return 1;
      const data = JSON.parse(raw) as Record<string, unknown>;
      const check = (name: string, value: unknown) => {
        const input = [...form.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)].find(
          (el) => el.value === value,
        );
        if (input) input.checked = true;
      };
      check('repite', data.repite);
      if (otro && typeof data.repite_otro === 'string') {
        otro.value = data.repite_otro.slice(0, LIMITS.repiteOtroMax);
      }
      check('origen', data.origen);
      check('terapia', data.terapia);
      if (nombre && typeof data.nombre === 'string') nombre.value = data.nombre.slice(0, 40);
      if (prefijo && typeof data.prefijo === 'string') {
        if ([...prefijo.options].some((o) => o.value === data.prefijo))
          prefijo.value = data.prefijo;
      }
      if (telefono && typeof data.telefono === 'string')
        telefono.value = data.telefono.slice(0, 20);
      if (typeof data.event_id === 'string' && /^[0-9a-f-]{36}$/i.test(data.event_id)) {
        eventId = data.event_id;
      }
      if (typeof data.started_at === 'number' && data.started_at > 0) startedAt = data.started_at;
      const step = Number(data.step);
      // No se puede volver a un paso posterior a uno sin completar.
      let target = 1;
      for (let s = 1; s < Math.min(Math.max(step, 1), total); s += 1) {
        if (validateStep(s, false)) break;
        target = s + 1;
      }
      return target;
    } catch {
      return 1;
    }
  }

  // ---------- Navegación entre pasos ----------
  function applyNav(step: number): void {
    const answered =
      (step === 1 && isRepite(radioValue('repite'))) ||
      (step === 2 && isOrigen(radioValue('origen'))) ||
      (step === 3 && isTerapia(radioValue('terapia')));
    if (backBtn) backBtn.hidden = step === 1;
    if (nextBtn) nextBtn.hidden = step === total || (step <= 3 && !answered);
    if (submitBtn) submitBtn.hidden = step !== total;
    if (regalo) regalo.hidden = step !== total;
  }

  function animateHeight(fromHeight: number): void {
    window.clearTimeout(heightTimer);
    root.style.height = '';
    const toHeight = root.offsetHeight;
    if (Math.abs(toHeight - fromHeight) < 2) return;
    root.style.height = `${fromHeight}px`;
    void root.offsetHeight;
    root.classList.add('is-resizing');
    root.style.height = `${toHeight}px`;
    heightTimer = window.setTimeout(() => {
      root.classList.remove('is-resizing');
      root.style.height = '';
    }, 360);
  }

  function focusTitle(step: number): void {
    steps[step - 1]
      ?.querySelector<HTMLElement>('[data-paso-titulo]')
      ?.focus({ preventScroll: true });
  }

  function showStep(step: number, { focus = true, animate = true } = {}): void {
    const previous = steps[current - 1];
    const dir = step >= current ? 1 : -1;
    const withMotion = animate && !reduceMotion() && previous !== undefined && step !== current;
    const previousTop = previous?.offsetTop ?? 0;
    const fromHeight = root.offsetHeight;
    current = step;
    for (const fs of steps) {
      const isCurrent = Number(fs.dataset.step) === step;
      fs.classList.remove('is-entering');
      if (fs === previous && withMotion) continue;
      fs.hidden = !isCurrent;
      if (isCurrent && withMotion) {
        fs.style.setProperty('--dir', String(dir));
        void fs.offsetWidth;
        fs.classList.add('is-entering');
      }
    }
    if (withMotion && previous) {
      window.clearTimeout(leaveTimer);
      steps.forEach((fs) => {
        if (fs === previous) return;
        fs.classList.remove('is-leaving');
        fs.style.top = '';
      });
      previous.style.setProperty('--dir', String(dir));
      previous.style.top = `${previousTop}px`;
      previous.classList.add('is-leaving');
      leaveTimer = window.setTimeout(() => {
        previous.classList.remove('is-leaving');
        previous.style.top = '';
        previous.hidden = Number(previous.dataset.step) !== current;
      }, LEAVE_MS);
    }
    applyNav(step);
    if (withMotion) animateHeight(fromHeight);
    if (progressText) progressText.textContent = `${step} de ${total}`;
    if (progressFill) progressFill.style.transform = `scaleX(${step / total})`;
    if (focus) {
      if (live) live.textContent = `Pregunta ${step} de ${total}`;
      focusTitle(step);
      const rect = root.getBoundingClientRect();
      const headerH = document.querySelector<HTMLElement>('[data-header]')?.offsetHeight ?? 60;
      if (rect.top < headerH || rect.top > window.innerHeight * 0.6) {
        window.scrollTo({
          top: rect.top + window.scrollY - headerH - 12,
          behavior: reduceMotion() ? 'auto' : 'smooth',
        });
      }
    }
    saveProgress();
  }

  function completeStep(step: number): void {
    if (completed.has(step)) return;
    completed.add(step);
    const stepName = STEP_NAMES[step - 1];
    trackEvent('form_step', { step, step_name: stepName ?? '' });
    pixelOnce(`rtc_px_step${step}`, () => pixelTrack('FormStep', { step, step_name: stepName }));
  }

  function next(): void {
    window.clearTimeout(advanceTimer);
    const bad = validateStep(current, true);
    if (bad) {
      focusField(bad);
      reportError(current, bad);
      return;
    }
    completeStep(current);
    if (current < total) showStep(current + 1);
    else form.requestSubmit();
  }

  function back(): void {
    window.clearTimeout(advanceTimer);
    if (current > 1) showStep(current - 1);
  }

  // ---------- Modo "una pregunta cada vez" ----------
  form.noValidate = true;
  root.classList.add('is-enhanced');
  if (progress) progress.hidden = false;
  const startStep = restoreProgress();
  current = startStep;
  showStep(startStep, { focus: false, animate: false });
  if (submitText) submitText.textContent = SUBMIT_LABEL;

  // Vuelta del envío sin JS con error.
  const params = new URLSearchParams(window.location.search);
  if (params.get('error') === '1' && notice) {
    notice.textContent = MESSAGES.envioSinJs;
    notice.hidden = false;
    params.delete('error');
    const qs = params.toString();
    history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}#formulario`);
  }

  // FormStart: primera interacción con el paso 1 (una vez por sesión).
  const formStart = () => {
    if (current !== 1) return;
    pixelOnce('rtc_px_formstart', () => pixelTrack('FormStart'));
  };
  steps[0]?.addEventListener('pointerdown', formStart, { passive: true });
  steps[0]?.addEventListener('focusin', formStart);

  // ViewContent: la primera vez que el formulario entra en pantalla (píxel y CAPI, mismo id).
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        io.disconnect();
        if (!hasMarketingConsent() || !sessionOnce('rtc_viewcontent')) return;
        const id = viewContentId();
        pixelTrack('ViewContent', { content_name: 'Formulario' }, { eventID: id });
        sendVisit('ViewContent', id);
      },
      { threshold: 0.3 },
    );
    io.observe(root);
  }

  // Otro CTA pide el foco: la pregunta pendiente (o la gracias si ya se envió).
  document.addEventListener('rtc:enfocar-formulario', () => {
    if (sent) doneTitle?.focus({ preventScroll: true });
    else focusTitle(current);
  });

  // Al volver desde WhatsApp el navegador puede restaurar la página tal cual: con la solicitud ya
  // enviada se queda la gracias con el plan B a la vista.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && sent && planB) planB.hidden = false;
  });

  // ---------- Eventos ----------
  form.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('[data-siguiente]')) next();
    else if (target?.closest('[data-atras]')) back();
  });

  // Pasos 1 y 2: tocar una opción avanza; con las flechas solo se mueve la selección.
  form.addEventListener('keydown', (event) => {
    if (event.target instanceof HTMLInputElement && event.target.type === 'radio') {
      arrowNav = event.key.startsWith('Arrow');
      if (event.key === 'Enter') {
        event.preventDefault();
        next();
      }
      return;
    }
    if (event.key !== 'Enter' || event.isComposing) return;
    if (
      !(event.target instanceof HTMLInputElement) &&
      !(event.target instanceof HTMLSelectElement)
    ) {
      return; // botones y enlaces: comportamiento nativo
    }
    if (event.target instanceof HTMLInputElement && event.target.type === 'checkbox') return;
    event.preventDefault();
    next();
  });

  form.addEventListener('change', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'radio') return;
    const step = input.name === 'repite' ? 1 : input.name === 'origen' ? 2 : 3;
    setError(input.name as Field, null);
    notice?.setAttribute('hidden', '');
    applyNav(current);
    saveProgress();
    const viaArrow = arrowNav;
    arrowNav = false;
    if (viaArrow || step !== current) return;
    // «Otra cosa»: sin avanzar, al campo de texto para que lo cuente.
    if (step === 1 && input.value === REPITE_OTRA) {
      window.clearTimeout(advanceTimer);
      window.setTimeout(() => otro?.focus({ preventScroll: true }), 60);
      return;
    }
    window.clearTimeout(advanceTimer);
    advanceTimer = window.setTimeout(() => {
      if (current === step && !validateStep(step, false)) next();
    }, AUTO_ADVANCE_MS);
  });

  otro?.addEventListener('input', saveProgress);
  nombre?.addEventListener('input', () => {
    if (validateNombre(nombre.value)) setError('nombre', null);
    saveProgress();
  });
  telefono?.addEventListener('input', () => {
    if (normalizePhone(telefono.value, prefijo?.value ?? '+34')) setError('telefono', null);
    saveProgress();
  });
  // Número pegado o autocompletado con +34 (o 0034): el prefijo va a su casilla.
  const splitPrefix = () => {
    if (!telefono || !prefijo) return;
    const m = telefono.value.trim().match(/^(?:\+|00)\s*(\d{1,4})[\s.-]*([\d\s.-]{6,})$/);
    if (!m?.[1] || !m[2]) return;
    const option = [...prefijo.options].find((o) => o.value === `+${m[1]}`);
    if (!option || !normalizePhone(m[2], option.value)) return;
    prefijo.value = option.value;
    telefono.value = m[2].trim();
    setError('telefono', null);
  };
  telefono?.addEventListener('change', splitPrefix);
  telefono?.addEventListener('paste', () => window.setTimeout(splitPrefix, 0));
  prefijo?.addEventListener('change', () => {
    if (normalizePhone(telefono?.value ?? '', prefijo.value)) setError('telefono', null);
    saveProgress();
  });
  privacidad?.addEventListener('change', () => {
    if (privacidad.checked) setError('privacidad', null);
  });

  // ---------- Envío ----------
  function setSubmitting(on: boolean): void {
    submitting = on;
    if (submitBtn) {
      submitBtn.disabled = on;
      submitBtn.setAttribute('aria-busy', String(on));
    }
    if (submitText) submitText.textContent = on ? 'Enviando…' : SUBMIT_LABEL;
  }

  function buildPayload(): LeadPayload {
    const attribution = getAttribution();
    return {
      repite: radioValue('repite') as LeadPayload['repite'],
      repite_otro: repiteOtro(radioValue('repite'), otro?.value),
      origen: radioValue('origen') as LeadPayload['origen'],
      terapia: radioValue('terapia') as LeadPayload['terapia'],
      nombre: (nombre?.value ?? '').trim().replace(/\s+/g, ' ').slice(0, LIMITS.nombreMax),
      telefono: normalizePhone(telefono?.value ?? '', prefijo?.value ?? '+34') ?? '',
      prefijo: prefijo?.value ?? '+34',
      privacidad: privacidad?.checked === true,
      utm_source: attribution.utm_source,
      utm_medium: attribution.utm_medium,
      utm_campaign: attribution.utm_campaign,
      utm_content: attribution.utm_content,
      utm_term: attribution.utm_term,
      fbclid: attribution.fbclid,
      landing_url: `${window.location.origin}${window.location.pathname}`,
      device: detectDevice(),
      event_id: eventId,
      website: honeypot?.value ?? '',
      started_at: startedAt,
      submitted_at: Date.now(),
    };
  }

  function waLink(payload: LeadPayload): string {
    const text = whatsappMessage(payload.nombre, payload.repite, payload.repite_otro);
    return `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
  }

  function showThanks(payload: LeadPayload): void {
    window.clearTimeout(heightTimer);
    root.classList.remove('is-resizing');
    root.style.height = '';
    const fromHeight = root.offsetHeight;
    form.hidden = true;
    if (progress) progress.hidden = true;
    notice?.setAttribute('hidden', '');
    if (doneTitle) doneTitle.textContent = `Gracias, ${payload.nombre}.`;
    if (done) done.hidden = false;
    if (!reduceMotion()) animateHeight(fromHeight);
    doneTitle?.focus({ preventScroll: true });
    const rect = root.getBoundingClientRect();
    if (rect.top < 60 || rect.bottom > window.innerHeight) {
      root.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
    }
    window.setTimeout(() => {
      if (planB) planB.hidden = false;
    }, PLAN_B_MS);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitting || sent) return;

    for (let step = 1; step <= total; step += 1) {
      const bad = validateStep(step, true);
      if (bad) {
        if (step !== current) showStep(step);
        focusField(bad);
        reportError(step, bad);
        return;
      }
    }
    completeStep(total);
    trackEvent('form_submit');

    const payload = buildPayload();
    if (formError) formError.hidden = true;
    setSubmitting(true);

    let data: LeadResponse;
    try {
      try {
        data = await postLead(payload);
      } catch (error) {
        if (error instanceof ValidationError) throw error;
        // Un reintento automático (red inestable), con el mismo event_id.
        data = await postLead({ ...payload, submitted_at: Date.now() });
      }
    } catch (error) {
      setSubmitting(false);
      if (error instanceof ValidationError) {
        const order: Field[] = ['repite', 'origen', 'terapia', 'nombre', 'telefono', 'privacidad'];
        const field = order.find((f) => error.fields.includes(f));
        const step = field ? Math.min(order.indexOf(field) + 1, total) : total;
        if (step !== current) showStep(step);
        if (field) {
          validateStep(step, true);
          setError(
            field,
            field === 'telefono'
              ? phoneMessage()
              : MESSAGES[field === 'privacidad' ? 'consentimiento' : field],
          );
          focusField(field);
        }
        reportError(step, field ?? 'envio', 'server_validation');
        return;
      }
      addPending(payload);
      if (submitText) submitText.textContent = 'Reintentar el envío';
      if (formError) {
        formError.textContent = MESSAGES.envio;
        formError.hidden = false;
      }
      const reason =
        error instanceof Error
          ? error.name === 'AbortError'
            ? 'timeout'
            : error.message
          : 'unknown';
      reportError(total, 'envio', reason.slice(0, 40));
      return;
    }

    // 1. Guardado. 2. Lead (píxel + CAPI, mismo event_id) antes de salir de la página. Solo si el
    // servidor confirma que lo ha guardado: un envío antispam (campo trampa relleno o demasiado
    // rápido) recibe ok sin `saved` y no cuenta como Lead.
    sent = true;
    removePending(payload.event_id);
    clearProgress();
    const isLead = data.saved === true && !payload.website;
    if (isLead) {
      trackEvent('lead');
      trackLead(payload.event_id);
      sendCapiLead(payload, data.sig);
    }

    // 3. Gracias en la tarjeta.
    showThanks(payload);

    // 4. WhatsApp en la misma pestaña, con el mensaje escrito.
    const href = waLink(payload);
    window.setTimeout(() => {
      if (isLead) pixelTrack('Contact', { content_name: 'Formulario' });
      trackEvent('whatsapp_auto');
      window.setTimeout(() => window.location.assign(href), 60);
    }, WA_DELAY_MS);
  });

  // Teclado abierto en móvil: el campo activo y su botón (Continuar o Enviar) a la vista.
  const vv = window.visualViewport;
  function keepVisible(): void {
    const field = document.activeElement;
    const isText = field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement;
    if (!vv || !isText || !form.contains(field)) return;
    if (field.type === 'radio' || field.type === 'checkbox') return;
    const button = current === total ? submitBtn : nextBtn;
    if (!button || button.hidden) return;
    const headerH = document.querySelector<HTMLElement>('[data-header]')?.offsetHeight ?? 60;
    const visibleBottom = vv.offsetTop + vv.height;
    const fieldTop = field.getBoundingClientRect().top;
    const buttonBottom = button.getBoundingClientRect().bottom + 12;
    if (buttonBottom <= visibleBottom) return;
    // Sube lo justo para ver el botón sin que el campo pase por debajo del header.
    const delta = Math.min(buttonBottom - visibleBottom, fieldTop - headerH - 8);
    if (delta > 4) window.scrollBy({ top: delta, behavior: 'auto' });
  }
  let vvTimer = 0;
  vv?.addEventListener('resize', () => {
    window.clearTimeout(vvTimer);
    vvTimer = window.setTimeout(keepVisible, 120);
  });
  form.addEventListener('focusin', () => {
    window.clearTimeout(vvTimer);
    vvTimer = window.setTimeout(keepVisible, 350);
  });

  // Antes de cerrar o recargar a medias: el progreso queda guardado.
  window.addEventListener('pagehide', saveProgress);

  void retryPending();
}

const root = document.querySelector<HTMLElement>('[data-form-root]');
const form = document.getElementById('lead-form');
if (root && form instanceof HTMLFormElement) init(root, form);
