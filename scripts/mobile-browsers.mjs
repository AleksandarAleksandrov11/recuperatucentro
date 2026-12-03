/**
 * npm run qa:browsers   (antes: npm run qa:build)
 * Emula los navegadores internos de Instagram y Facebook (donde abrirán casi todas desde el
 * anuncio), en iOS (WebKit) y Android (Chromium): user agent real de cada app y viewport reducido
 * por la barra del navegador interno. En cada uno: la página se ve sin scroll horizontal, el
 * formulario empieza a menos de una pantalla, el flujo completo funciona y, al enviar, WhatsApp se
 * abre en la misma pestaña con el número y el mensaje correctos. Deja capturas en
 * source/qa/capturas/navegadores/.
 */
import { spawn } from 'node:child_process';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { chromium, webkit } from '@playwright/test';

const PORT = 4400;
const SITE = `http://127.0.0.1:${PORT}`;
const OUT = 'source/qa/capturas/navegadores';
const LEADS = 'qa/.tmp/browsers-leads.jsonl';
const IOS =
  '(iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83';
const ANDROID =
  '(Linux; Android 14; SM-S918B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36';
const BROWSERS = [
  {
    name: 'instagram-ios',
    engine: webkit,
    viewport: { width: 390, height: 664 },
    ua: `Mozilla/5.0 ${IOS} Instagram 357.0.0.25.101 (iPhone15,2; iOS 18_1; es_ES; es; scale=3.00; 1179x2556; 664617181)`,
  },
  {
    name: 'facebook-ios',
    engine: webkit,
    viewport: { width: 390, height: 680 },
    ua: `Mozilla/5.0 ${IOS} [FBAN/FBIOS;FBAV/489.0.0.40.104;FBBV/672345678;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBID/phone;FBLC/es_ES;FBOP/5]`,
  },
  {
    name: 'instagram-android',
    engine: chromium,
    viewport: { width: 412, height: 780 },
    ua: `Mozilla/5.0 ${ANDROID} Instagram 357.0.0.25.101 Android (34/14; 480dpi; 1080x2340; samsung; SM-S918B; dm3q; qcom; es_ES; 664617181)`,
  },
  {
    name: 'facebook-android',
    engine: chromium,
    viewport: { width: 412, height: 790 },
    ua: `Mozilla/5.0 ${ANDROID} [FB_IAB/FB4A;FBAV/489.0.0.38.109;]`,
  },
];

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${detail ? ` · ${detail}` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

await rm(LEADS, { force: true });
await mkdir(OUT, { recursive: true });
const server = spawn('node', ['scripts/qa-server.mjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    LEAD_MOCK: '1',
    LEAD_MOCK_FILE: LEADS,
    CAPI_SIGNING_SECRET: 'qa',
  },
  stdio: 'ignore',
});
for (let i = 0; i < 50; i++) {
  try {
    if ((await fetch(SITE)).ok) break;
  } catch {
    await sleep(150);
  }
}

try {
  for (const b of BROWSERS) {
    const browser = await b.engine.launch();
    const ctx = await browser.newContext({
      viewport: b.viewport,
      userAgent: b.ua,
      hasTouch: true,
      isMobile: b.engine === chromium,
      deviceScaleFactor: 2,
      locale: 'es-ES',
    });
    let wa = null;
    await ctx.route('https://wa.me/**', (route) => {
      wa = route.request().url();
      return route.fulfill({ body: 'WhatsApp (QA)' });
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(
      `${SITE}/?utm_source=${b.name.split('-')[0]}&utm_medium=paid_social&utm_campaign=QA&fbclid=IwAR0Browsers123`,
      {
        waitUntil: 'networkidle',
      },
    );
    await page.screenshot({ path: `${OUT}/${b.name}-inicio-banner.png` });
    await page.getByRole('button', { name: 'Rechazar' }).click();
    await page.screenshot({ path: `${OUT}/${b.name}-inicio.png` });
    const layout = await page.evaluate(() => ({
      overflow: document.scrollingElement.scrollWidth > document.documentElement.clientWidth,
      formTop: document.getElementById('formulario').getBoundingClientRect().top + window.scrollY,
      vh: window.innerHeight,
    }));
    check(`${b.name}: sin scroll horizontal`, !layout.overflow);
    check(
      `${b.name}: el formulario empieza a menos de una pantalla y media`,
      layout.formTop < layout.vh * 1.5,
      `${Math.round(layout.formTop)} / ${layout.vh}`,
    );

    await page.locator('a[data-cta="hero"]').click();
    await sleep(1200);
    await page.getByText('Elijo siempre el mismo tipo de pareja').click();
    await sleep(600);
    await page.getByText('No lo sé, nunca lo he mirado', { exact: true }).click();
    await sleep(600);
    await page.getByText('Sí, varios, y sigo repitiendo lo mismo').click();
    await sleep(600);
    await page.fill('#nombre', 'PRUEBA');
    await page.keyboard.press('Enter');
    await sleep(600);
    await page.locator('#telefono').focus();
    await page.fill('#telefono', '600000000');
    await page.locator('#privacidad').check();
    await page.screenshot({ path: `${OUT}/${b.name}-paso-4.png` });
    await sleep(3000);
    await page.getByRole('button', { name: 'Enviar y hablar con Lorena' }).click();
    await sleep(500);
    await page.screenshot({ path: `${OUT}/${b.name}-gracias.png` });
    for (let i = 0; i < 30 && !wa; i++) await sleep(150);
    const lead = (await readFile(LEADS, 'utf8'))
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
      .at(-1);
    check(
      `${b.name}: lead guardado con las tres respuestas`,
      lead?.nombre === 'PRUEBA' &&
        lead?.repite === 'Elijo siempre el mismo tipo de pareja' &&
        lead?.origen === 'No lo sé, nunca lo he mirado' &&
        lead?.terapia === 'Sí, varios, y sigo repitiendo lo mismo',
    );
    check(
      `${b.name}: UTM del anuncio en el lead`,
      lead?.utm_source === b.name.split('-')[0] && lead?.utm_campaign === 'QA',
    );
    check(
      `${b.name}: WhatsApp se abre solo con el número y el mensaje`,
      decodeURIComponent(wa ?? '').startsWith(
        'https://wa.me/34661864120?text=Hola Lorena, soy PRUEBA. Acabo de rellenar el formulario de tu web y quiero ver el taller gratuito. Lo que más se repite en mi vida: Elijo siempre el mismo tipo de pareja.',
      ),
    );
    check(`${b.name}: sin errores de JavaScript`, errors.length === 0, errors.join(' | '));
    await browser.close();
  }
} catch (error) {
  check('El script terminó sin errores', false, String(error));
} finally {
  server.kill();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones correctas.`);
process.exit(failed.length ? 1 : 0);
