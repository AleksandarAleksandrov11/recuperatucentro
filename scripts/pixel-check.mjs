/**
 * npm run qa:pixel   (antes: npm run qa:build, que compila con un ID de píxel de prueba)
 * Comprueba el Meta Pixel con el fbevents.js REAL de Meta (se descarga de connect.facebook.net).
 * Los eventos que irían a facebook.com/tr se capturan y se responden en local: no llega nada a Meta.
 *
 * Comprueba:
 *  1. Sin elegir y al rechazar cookies: ninguna petición a Meta (ni script ni eventos) y ningún
 *     evento de visita a /api/event-capi. El Lead de la CAPI sí sale (con el mismo event_id del lead).
 *  2. Al aceptar (sin recargar): PageView con el mismo event_id en el píxel y en la CAPI;
 *     ViewContent al ver el formulario (mismo event_id en los dos); FormStart; FormStep 1..4 con
 *     step y step_name; Lead SOLO tras el ok de /api/lead, con eventID = event_id del lead y de la
 *     CAPI, una sola vez y ANTES de salir a WhatsApp; Contact antes de WhatsApp. Ningún evento lleva
 *     las respuestas del formulario.
 *  3. Retirar el consentimiento: consent revoke, se borran _fbp y _fbc y no sale nada más.
 *  4. Si /api/lead falla: no hay Lead, la solicitud queda pendiente y se envía (con su Lead, una
 *     vez) en la siguiente visita.
 *  5. Con red 3G lenta, el Lead (píxel y CAPI) sale antes de la navegación a WhatsApp.
 *  6. Campo trampa relleno (bot): el servidor no guarda nada y no sale ningún Lead.
 *  7. Doble clic en Enviar: un solo lead guardado y un solo Lead.
 */
import { spawn } from 'node:child_process';
import { readFileSync, rmSync, existsSync } from 'node:fs';
import { chromium } from '@playwright/test';

const PORT = 4392;
const SITE = `http://127.0.0.1:${PORT}`;
const LEADS = 'qa/.tmp/pixel-leads.jsonl';
const CAPI = 'qa/.tmp/pixel-capi.jsonl';
const FBCLID = 'IwAR0QaPixelCheck123';
const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==', 'base64');
// Textos de las respuestas y datos personales en claro (los step_name son nombres de paso, no respuestas).
const ANSWERS = /límites|pareja|roles|alguno|varios|primer proceso|PRUEBA|600000000/i;

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${detail ? ` · ${detail}` : ''}`);
};
const readJsonl = (f) =>
  existsSync(f)
    ? readFileSync(f, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l))
    : [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (fn, ms = 10000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return true;
    await sleep(150);
  }
  return false;
};

rmSync(LEADS, { force: true });
rmSync(CAPI, { force: true });
const server = spawn('node', ['scripts/qa-server.mjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    LEAD_MOCK: '1',
    LEAD_MOCK_FILE: LEADS,
    CAPI_MOCK_FILE: CAPI,
    CAPI_SIGNING_SECRET: 'qa-firma-capi',
  },
  stdio: 'ignore',
});
await waitFor(async () => {
  try {
    return (await fetch(SITE)).ok;
  } catch {
    return false;
  }
});
const pixelId = (await (await fetch(SITE)).text()).match(/data-pixel-id="(\d+)"/)?.[1];
if (!pixelId) {
  console.error('El build no tiene ID de píxel: ejecuta npm run qa:build (sin --sin-pixel).');
  server.kill();
  process.exit(1);
}

const fbevents = await (await fetch('https://connect.facebook.net/en_US/fbevents.js')).text();
const browser = await chromium.launch();

async function newContext() {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: UA,
    locale: 'es-ES',
    isMobile: true,
    hasTouch: true,
  });
  const log = { meta: [], events: [], visits: [], capiLead: [], timeline: [] };
  ctx.on('request', (r) => {
    const u = new URL(r.url());
    if (/facebook\.(net|com)$/.test(u.hostname)) log.meta.push(u.href);
    if (u.pathname === '/api/event-capi') log.visits.push(JSON.parse(r.postData() ?? '{}'));
    if (u.pathname === '/api/lead-capi') {
      log.capiLead.push(JSON.parse(r.postData() ?? '{}'));
      log.timeline.push('capi-lead');
    }
  });
  await ctx.route('https://wa.me/**', (route) => {
    log.timeline.push('whatsapp');
    log.wa = route.request().url();
    return route.fulfill({ body: 'WhatsApp (QA)' });
  });
  // fbevents.js real (descargado una vez). La configuración del píxel se pide a Meta tal cual
  // (es pública y no registra ningún evento).
  await ctx.route('https://connect.facebook.net/en_US/fbevents.js', (route) =>
    route.fulfill({ body: fbevents, contentType: 'application/javascript' }),
  );
  await ctx.route(/https:\/\/www\.facebook\.com\/(tr|privacy_sandbox)/, async (route) => {
    const req = route.request();
    const params = new URLSearchParams(new URL(req.url()).search);
    const body = req.postData();
    if (body && !params.get('ev')) {
      if ((req.headers()['content-type'] ?? '').startsWith('multipart/')) {
        for (const m of body.matchAll(/name="([^"]+)"\r?\n\r?\n([\s\S]*?)\r?\n--/g))
          params.set(m[1], m[2]);
      } else new URLSearchParams(body).forEach((v, k) => params.set(k, v));
    }
    const ev = Object.fromEntries(params);
    if (ev.ev) {
      log.events.push(ev);
      log.timeline.push(`px:${ev.ev}`);
    }
    await route.fulfill({ status: 200, contentType: 'image/gif', body: GIF });
  });
  return { ctx, log };
}
const evs = (log, name) => log.events.filter((e) => e.ev === name);

async function fillForm(page, nombre = 'PRUEBA') {
  await page.locator('a[data-cta="hero"]').click();
  await page.waitForTimeout(900);
  await page.getByText('Reacciono con mis hijos o mi pareja como no quiero').click();
  await page.waitForTimeout(600);
  await page.getByText('No lo sé, nunca lo he mirado', { exact: true }).click();
  await page.waitForTimeout(600);
  await page.getByText('Sí, alguno', { exact: true }).click();
  await page.waitForTimeout(600);
  await page.fill('#nombre', nombre);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForTimeout(600);
  await page.fill('#telefono', '600000000');
  await page.locator('#privacidad').check();
  await page.waitForTimeout(3100); // tiempo mínimo antispam
}

try {
  // 1) Sin elegir y rechazando.
  {
    const { ctx, log } = await newContext();
    const page = await ctx.newPage();
    await page.goto(`${SITE}/?fbclid=${FBCLID}`, { waitUntil: 'networkidle' });
    check('Sin elegir cookies: ninguna petición a Meta', log.meta.length === 0);
    await page.getByRole('button', { name: 'Rechazar' }).click();
    await fillForm(page);
    await page.getByRole('button', { name: 'Enviar y hablar con Lorena' }).click();
    await waitFor(() => log.wa);
    check(
      'Al rechazar: ninguna petición a Meta en toda la visita',
      log.meta.length === 0,
      `${log.meta.length}`,
    );
    check('Al rechazar: ninguna visita a /api/event-capi', log.visits.length === 0);
    const lead = readJsonl(LEADS).at(-1);
    check(
      'Al rechazar: el Lead de la CAPI sale con el event_id del lead',
      log.capiLead.length === 1 && log.capiLead[0].event_id === lead?.request_id,
    );
    check('Al rechazar: la CAPI no lleva fbp', !log.capiLead[0]?.fbp);
    check('Al rechazar: se abre WhatsApp', Boolean(log.wa));
    await ctx.close();
  }

  // 2) Aceptar sin recargar y completar el embudo.
  const { ctx, log } = await newContext();
  const page = await ctx.newPage();
  await page.goto(`${SITE}/?fbclid=${FBCLID}&utm_source=fb&utm_campaign=QA`, {
    waitUntil: 'networkidle',
  });
  check('Antes de aceptar: nada de Meta', log.meta.length === 0);
  await page.getByRole('button', { name: 'Aceptar' }).click();
  await waitFor(() => evs(log, 'PageView').length > 0);
  check(
    'Al aceptar se carga el fbevents.js real',
    log.meta.some((u) => u.endsWith('/fbevents.js')),
  );
  const pv = evs(log, 'PageView');
  const pvCapi = log.visits.filter((v) => v.event_name === 'PageView');
  check('Un solo PageView en el píxel', pv.length === 1, `${pv.length}`);
  check(
    'PageView: mismo event_id en el píxel y en la CAPI',
    pv[0]?.eid && pvCapi.length === 1 && pvCapi[0].event_id === pv[0].eid,
  );
  const cookies = await ctx.cookies();
  check(
    'Cookie _fbc con el fbclid del anuncio',
    cookies.some((c) => c.name === '_fbc' && c.value.endsWith(FBCLID)),
  );

  await fillForm(page);
  const vc = evs(log, 'ViewContent');
  const vcCapi = log.visits.filter((v) => v.event_name === 'ViewContent');
  check('ViewContent una vez al ver el formulario', vc.length === 1, `${vc.length}`);
  check(
    'ViewContent: mismo event_id en el píxel y en la CAPI',
    vc[0]?.eid && vcCapi[0]?.event_id === vc[0].eid,
  );
  check('FormStart una vez', evs(log, 'FormStart').length === 1, `${evs(log, 'FormStart').length}`);
  const steps = evs(log, 'FormStep').map((e) => `${e['cd[step]']}:${e['cd[step_name]']}`);
  check(
    'FormStep de los pasos 1 a 4 con step y step_name',
    steps.join(',') === '1:repite,2:origen,3:terapia,4:nombre',
    steps.join(','),
  );
  check('Ningún Lead antes de enviar', evs(log, 'Lead').length === 0);

  await page.getByRole('button', { name: 'Enviar y hablar con Lorena' }).click();
  await waitFor(() => log.wa);
  await page.waitForTimeout(300);
  const lead = readJsonl(LEADS).at(-1);
  const leadPx = evs(log, 'Lead');
  check(
    'FormStep del paso 5 al enviar',
    evs(log, 'FormStep').some((e) => e['cd[step]'] === '5'),
  );
  check('Un solo Lead en el píxel', leadPx.length === 1, `${leadPx.length}`);
  check(
    'Un solo PageView en toda la visita (los CTA cambian la URL a #formulario)',
    evs(log, 'PageView').length === 1,
    `${evs(log, 'PageView').length}`,
  );
  check('Lead: eventID = event_id del lead guardado', leadPx[0]?.eid === lead?.request_id);
  check(
    'Lead: mismo event_id en la CAPI',
    log.capiLead.length === 1 && log.capiLead[0].event_id === lead?.request_id,
  );
  check(
    'Lead del píxel 955889623455481 con content_name «Taller gratuito»',
    leadPx[0]?.id === pixelId && leadPx[0]?.['cd[content_name]'] === 'Taller gratuito',
    `${leadPx[0]?.id} ${leadPx[0]?.['cd[content_name]']}`,
  );
  check(
    'Lead sin nombre ni teléfono (ni cifrados)',
    !Object.keys(leadPx[0] ?? {}).some((k) => k.startsWith('ud[')),
    Object.keys(leadPx[0] ?? {})
      .filter((k) => k.startsWith('ud['))
      .join(','),
  );
  const t = log.timeline;
  check(
    'Lead (píxel y CAPI) antes de abrir WhatsApp',
    t.indexOf('px:Lead') > -1 &&
      t.indexOf('px:Lead') < t.indexOf('whatsapp') &&
      t.indexOf('capi-lead') < t.indexOf('whatsapp'),
    t.join(' > '),
  );
  check(
    'Contact antes de abrir WhatsApp',
    t.indexOf('px:Contact') > -1 && t.indexOf('px:Contact') < t.indexOf('whatsapp'),
  );
  check(
    'WhatsApp con el número y el mensaje',
    decodeURIComponent(log.wa ?? '').startsWith(
      'https://wa.me/34661864120?text=Hola Lorena, soy PRUEBA.',
    ),
  );
  const leaks = log.events.filter((e) =>
    Object.entries(e).some(([k, v]) => k.startsWith('cd[') && ANSWERS.test(String(v))),
  );
  check(
    'Ningún evento del píxel lleva respuestas ni datos en claro',
    leaks.length === 0,
    leaks
      .map(
        (e) =>
          `${e.ev}: ${Object.entries(e)
            .filter(([k, v]) => k.startsWith('cd[') && ANSWERS.test(String(v)))
            .map(([k, v]) => `${k}=${v}`)
            .join(' ')}`,
      )
      .join(' | '),
  );
  const capi = readJsonl(CAPI);
  check(
    'La CAPI nunca recibe las respuestas',
    !capi.some((e) => ANSWERS.test(JSON.stringify(e.data?.[0]?.custom_data ?? {}))) &&
      !capi.some((e) => /límites|alguno/.test(JSON.stringify(e))),
  );
  check(
    'El lead guardado no lleva IDs de Meta',
    lead && !/fbclid|fbc|fbp|IwAR/.test(JSON.stringify(lead)),
  );
  await ctx.close();

  // 3) Retirar el consentimiento.
  {
    const { ctx, log } = await newContext();
    const page = await ctx.newPage();
    await page.goto(`${SITE}/?fbclid=${FBCLID}`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await waitFor(() => evs(log, 'PageView').length > 0);
    await page.waitForTimeout(800);
    await page.locator('[data-abrir-cookies]').click();
    await page.locator('label.cb__cat', { hasText: 'Marketing' }).click();
    await page.getByRole('button', { name: 'Guardar mi elección' }).click();
    const before = log.events.length;
    const cookies = await ctx.cookies();
    check(
      'Al retirar: se borran _fbp y _fbc',
      !cookies.some((c) => c.name === '_fbp' || c.name === '_fbc'),
    );
    const revoked = await page.evaluate(
      () => JSON.parse(localStorage.getItem('rtc_consent') ?? '{}').marketing === false,
    );
    check('Al retirar: queda guardado marketing = false', revoked);
    await page.evaluate(() => window.scrollTo(0, document.getElementById('formulario').offsetTop));
    await page.getByText('Otra cosa').click();
    await page.waitForTimeout(1200);
    check(
      'Al retirar: no sale ningún evento más',
      log.events.length === before,
      `${log.events.length - before}`,
    );
    await ctx.close();
  }

  // 4) Envío fallido: sin Lead; queda pendiente y se envía en la siguiente visita.
  {
    const { ctx, log } = await newContext();
    const page = await ctx.newPage();
    await page.goto(SITE, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await page.route('**/api/lead', (route) =>
      route.fulfill({
        status: 502,
        contentType: 'application/json',
        body: '{"ok":false,"error":"upstream"}',
      }),
    );
    await fillForm(page, 'PRUEBA');
    await page.getByRole('button', { name: 'Enviar y hablar con Lorena' }).click();
    await page.waitForTimeout(1500);
    check('Si falla el envío: no hay Lead ni WhatsApp', evs(log, 'Lead').length === 0 && !log.wa);
    const errVisible = await page.locator('[data-form-error]').isVisible();
    check('Si falla el envío: mensaje de error visible', errVisible);
    const pending = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('rtc_pending_leads') ?? '[]'),
    );
    check('Si falla el envío: la solicitud queda pendiente', pending.length === 1);
    await page.unroute('**/api/lead');
    const before = readJsonl(LEADS).length;
    await page.goto(SITE, { waitUntil: 'networkidle' });
    await waitFor(() => readJsonl(LEADS).length > before, 6000);
    await waitFor(() => evs(log, 'Lead').length > 0, 4000);
    const after = await page.evaluate(() => localStorage.getItem('rtc_pending_leads'));
    check('Siguiente visita: el lead pendiente se guarda', readJsonl(LEADS).length === before + 1);
    check(
      'Siguiente visita: Lead una vez con el mismo event_id',
      evs(log, 'Lead').length === 1 && evs(log, 'Lead')[0].eid === pending[0]?.event_id,
    );
    check('Siguiente visita: ya no queda pendiente', after === null);
    await ctx.close();
  }

  // 5) Red 3G lenta.
  {
    const { ctx, log } = await newContext();
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await page.goto(SITE, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await waitFor(() => evs(log, 'PageView').length > 0);
    await fillForm(page);
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 400,
      downloadThroughput: (400 * 1024) / 8,
      uploadThroughput: (400 * 1024) / 8,
    });
    await page.getByRole('button', { name: 'Enviar y hablar con Lorena' }).click();
    await waitFor(() => log.wa, 20000);
    const t = log.timeline;
    check(
      '3G lenta: Lead del píxel y de la CAPI antes de WhatsApp',
      t.indexOf('px:Lead') > -1 &&
        t.indexOf('px:Lead') < t.indexOf('whatsapp') &&
        t.indexOf('capi-lead') > -1 &&
        t.indexOf('capi-lead') < t.indexOf('whatsapp'),
      t.join(' > '),
    );
    check('3G lenta: un solo Lead', evs(log, 'Lead').length === 1);
    await ctx.close();
  }

  // 6) Campo trampa relleno: sin Lead.
  {
    const { ctx, log } = await newContext();
    const page = await ctx.newPage();
    await page.goto(SITE, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await waitFor(() => evs(log, 'PageView').length > 0);
    await fillForm(page);
    await page.evaluate(() => {
      document.getElementById('website').value = 'http://spam.example';
    });
    const before = readJsonl(LEADS).length;
    await page.getByRole('button', { name: 'Enviar y hablar con Lorena' }).click();
    await page.waitForTimeout(2000);
    check('Campo trampa relleno: no se guarda nada', readJsonl(LEADS).length === before);
    check(
      'Campo trampa relleno: ningún Lead (píxel ni CAPI) ni Contact',
      evs(log, 'Lead').length === 0 &&
        evs(log, 'Contact').length === 0 &&
        log.capiLead.length === 0,
    );
    await ctx.close();
  }

  // 7) Doble clic en Enviar: un solo Lead.
  {
    const { ctx, log } = await newContext();
    const page = await ctx.newPage();
    await page.goto(SITE, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Aceptar' }).click();
    await waitFor(() => evs(log, 'PageView').length > 0);
    await fillForm(page);
    const before = readJsonl(LEADS).length;
    await page.getByRole('button', { name: 'Enviar y hablar con Lorena' }).dblclick();
    await waitFor(() => log.wa);
    await page.waitForTimeout(500);
    check('Doble clic: un solo lead guardado', readJsonl(LEADS).length === before + 1);
    check(
      'Doble clic: un solo Lead en el píxel y en la CAPI',
      evs(log, 'Lead').length === 1 && log.capiLead.length === 1,
      `${evs(log, 'Lead').length} / ${log.capiLead.length}`,
    );
    await ctx.close();
  }
} catch (error) {
  check('El script terminó sin errores', false, String(error));
} finally {
  await browser.close();
  server.kill();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones correctas.`);
process.exit(failed.length ? 1 : 0);
