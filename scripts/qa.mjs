/**
 * npm run qa   (antes: npm run qa:build; arranca su propio servidor con vercel.json aplicado)
 * QA automático de maquetación y accesibilidad en los 17 tamaños del brief:
 * - sin scroll horizontal y ningún elemento fuera de la pantalla (salvo los carruseles),
 * - ningún botón partido en dos líneas y el botón del header sin pisar el logo,
 * - el formulario empieza como mucho a una pantalla del inicio (390x844),
 * - todas las fotos cargan, sin deformarse, y solo la del hero con prioridad,
 * - la barra fija: oculta al cargar, visible tras el hero, oculta con el formulario a la vista y
 *   con un campo enfocado, y nunca tapa el botón de enviar,
 * - el banner de cookies no tapa el formulario ni la barra fija,
 * - axe (WCAG 2.1 AA) sin violaciones en todas las páginas, en móvil y escritorio.
 * Uso: node scripts/qa.mjs [--engine=webkit|firefox]
 */
import { spawn } from 'node:child_process';
import { chromium, webkit, firefox } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const PORT = 4394;
const SITE = `http://127.0.0.1:${PORT}`;
const engineName =
  (process.argv.find((a) => a.startsWith('--engine=')) ?? '').split('=')[1] || 'chromium';
const engine = { chromium, webkit, firefox }[engineName];
const DEVICES = [
  [320, 568, true],
  [360, 740, true],
  [375, 667, true],
  [390, 844, true],
  [393, 852, true],
  [412, 915, true],
  [430, 932, true],
  [844, 390, true],
  [915, 412, true],
  [768, 1024, true],
  [820, 1180, true],
  [1024, 768, true],
  [1180, 820, true],
  [1280, 800, false],
  [1440, 900, false],
  [1920, 1080, false],
  [2560, 1440, false],
];
const PAGES = ['/', '/privacidad', '/cookies', '/aviso-legal', '/no-existe', '/gracias'];

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  if (!ok || process.env.QA_VERBOSE)
    console.log(`${ok ? 'OK   ' : 'FALLA'} ${name}${detail ? ` · ${detail}` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn('node', ['scripts/qa-server.mjs'], {
  env: { ...process.env, PORT: String(PORT), LEAD_MOCK: '1', CAPI_SIGNING_SECRET: 'qa' },
  stdio: 'ignore',
});
for (let i = 0; i < 50; i++) {
  try {
    if ((await fetch(SITE)).ok) break;
  } catch {
    await sleep(150);
  }
}

const browser = await engine.launch();
const newContext = (w, h, touch, consent = true) =>
  browser
    .newContext({
      viewport: { width: w, height: h },
      hasTouch: touch && engine !== firefox,
      isMobile: touch && engine === chromium,
      locale: 'es-ES',
      reducedMotion: 'reduce',
    })
    .then(async (ctx) => {
      if (consent)
        await ctx.addInitScript(() =>
          localStorage.setItem(
            'rtc_consent',
            JSON.stringify({ v: 1, analytics: false, marketing: false, ts: Date.now() }),
          ),
        );
      return ctx;
    });

async function loadAll(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 400) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 80));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState('networkidle');
  // Las fotos lazy pueden tardar algo más en decodificarse (WebKit).
  await page
    .waitForFunction(
      () =>
        [...document.images].every(
          (i) => i.closest('dialog') || (i.complete && i.naturalWidth > 0),
        ),
      null,
      { timeout: 8000 },
    )
    .catch(() => undefined);
  await sleep(200);
}

try {
  for (const [w, h, touch] of DEVICES) {
    const tag = `${engineName} ${w}x${h}`;
    const ctx = await newContext(w, h, touch);
    const page = await ctx.newPage();
    await page.goto(SITE, { waitUntil: 'networkidle' });
    await loadAll(page);

    const layout = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const scrollW = document.scrollingElement.scrollWidth;
      const inCarousel = (el) => el.closest('[data-marquesina], dialog');
      const offenders = [];
      for (const el of document.querySelectorAll('body *')) {
        if (inCarousel(el)) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position === 'fixed')
          continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.right > vw + 1 || r.left < -1) {
          if (el.closest('.trampa, .sr-only')) continue;
          offenders.push(
            `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} (${Math.round(r.left)}-${Math.round(r.right)})`,
          );
        }
      }
      // Botones y CTA en una sola línea.
      const wrapped = [...document.querySelectorAll('.boton, .cb__boton')]
        .filter((b) => b.offsetParent && b.offsetHeight > 62)
        .map((b) => `${b.textContent.trim()} (${b.offsetHeight}px)`);
      // Header: el botón no pisa el logo.
      const logo = document.querySelector('.header__logo .logo')?.getBoundingClientRect();
      const cta = document.querySelector('.header__cta')?.getBoundingClientRect();
      const headerOverlap = logo && cta ? logo.right > cta.left - 8 : false;
      // Fotos: cargadas y con su proporción (object-fit cover).
      const imgs = [...document.querySelectorAll('img')].filter((i) => !i.closest('dialog'));
      const broken = imgs
        .filter((i) => !i.complete || i.naturalWidth === 0)
        .map((i) => i.currentSrc || i.src);
      const notCover = imgs
        .filter((i) => i.closest('.foto, .hero__foto') && getComputedStyle(i).objectFit !== 'cover')
        .map((i) => i.alt.slice(0, 30));
      const eager = imgs.filter(
        (i) => i.loading === 'eager' && !i.classList.contains('logo__marca'),
      ).length;
      const formTop =
        document.getElementById('formulario').getBoundingClientRect().top + window.scrollY;
      const h1 = document.querySelector('h1').getBoundingClientRect();
      return {
        vw,
        scrollW,
        offenders: offenders.slice(0, 5),
        wrapped,
        headerOverlap,
        broken,
        notCover,
        eager,
        formTop,
        h1Top: h1.top,
      };
    });

    check(
      `${tag}: sin scroll horizontal`,
      layout.scrollW <= layout.vw,
      `${layout.scrollW} > ${layout.vw}`,
    );
    check(
      `${tag}: ningún elemento fuera de la pantalla`,
      layout.offenders.length === 0,
      layout.offenders.join(', '),
    );
    check(
      `${tag}: ningún botón en dos líneas`,
      layout.wrapped.length === 0,
      layout.wrapped.join(', '),
    );
    check(`${tag}: el botón del header no pisa el logo`, !layout.headerOverlap);
    check(`${tag}: todas las fotos cargan`, layout.broken.length === 0, layout.broken.join(', '));
    check(
      `${tag}: fotos con object-fit cover`,
      layout.notCover.length === 0,
      layout.notCover.join(', '),
    );
    check(`${tag}: solo una foto con prioridad`, layout.eager === 1, String(layout.eager));
    check(
      `${tag}: el titular se ve en la primera pantalla`,
      layout.h1Top < h,
      String(layout.h1Top),
    );
    if (w === 390 && h === 844) {
      check(
        `${tag}: el formulario empieza antes de 844 px`,
        layout.formTop <= 844,
        String(Math.round(layout.formTop)),
      );
    }

    // Barra fija (solo móvil).
    if (w < 768) {
      const sticky = page.locator('[data-sticky]');
      check(
        `${tag}: barra fija oculta al cargar`,
        !(await sticky.evaluate((e) => e.classList.contains('is-visible'))),
      );
      await page.evaluate(() =>
        window.scrollTo(0, document.querySelector('.pains').offsetTop + 200),
      );
      await sleep(400);
      check(
        `${tag}: barra fija visible tras el hero`,
        await sticky.evaluate((e) => e.classList.contains('is-visible')),
      );
      await page.evaluate(() => document.getElementById('formulario').scrollIntoView());
      await sleep(400);
      check(
        `${tag}: barra fija oculta con el formulario a la vista`,
        !(await sticky.evaluate((e) => e.classList.contains('is-visible'))),
      );
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await sleep(400);
      check(
        `${tag}: barra fija oculta con el footer a la vista`,
        !(await sticky.evaluate((e) => e.classList.contains('is-visible'))),
      );
    }

    // Paso 5: el botón de enviar no queda tapado por nada fijo.
    if (w < 768) {
      await page.evaluate(() => document.getElementById('formulario').scrollIntoView());
      await page.getByText('Otra cosa', { exact: true }).click();
      await sleep(500);
      await page.fill('#repite-otro', 'Me cuesta decir que no a mi madre');
      await page.getByRole('button', { name: 'Continuar' }).click();
      await sleep(500);
      await page.getByText('No lo sé, nunca lo he mirado', { exact: true }).click();
      await sleep(500);
      await page.getByText('Sí, alguno', { exact: true }).click();
      await sleep(500);
      await page.fill('#nombre', 'Ana');
      await page.keyboard.press('Enter');
      await sleep(500);
      await page.locator('#telefono').focus();
      await sleep(500);
      const sticky = await page
        .locator('[data-sticky]')
        .evaluate((e) => e.classList.contains('is-visible'));
      check(`${tag}: barra fija oculta con un campo enfocado`, !sticky);
      const covered = await page.evaluate(() => {
        // Si el botón queda por debajo de la pantalla, se baja hasta él (como haría la persona).
        const b = document.querySelector('[data-enviar]').getBoundingClientRect();
        if (b.bottom > window.innerHeight) window.scrollBy(0, b.bottom - window.innerHeight + 20);
        const r = document.querySelector('[data-enviar]').getBoundingClientRect();
        const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !el?.closest('[data-enviar]') ? (el?.className ?? 'nada') : '';
      });
      check(`${tag}: nada tapa el botón de enviar`, covered === '', covered);
    }
    await ctx.close();

    // Banner de cookies (primera visita): no tapa el formulario ni bloquea la lectura.
    if (touch && w < 768) {
      const c2 = await newContext(w, h, touch, false);
      const p2 = await c2.newPage();
      await p2.goto(SITE, { waitUntil: 'networkidle' });
      const banner = await p2.locator('#cookies-banner').boundingBox();
      check(
        `${tag}: el banner ocupa menos de un tercio de la pantalla`,
        banner && banner.height < h / 3 + 20,
        banner ? `${Math.round(banner.height)}px` : 'sin banner',
      );
      const buttons = await p2
        .locator('.cb__boton:visible')
        .evaluateAll((bs) => bs.map((b) => Math.round(b.getBoundingClientRect().height)));
      check(
        `${tag}: Aceptar, Rechazar y Configurar con el mismo peso`,
        buttons.length === 3 && new Set(buttons).size === 1,
        buttons.join(','),
      );
      await p2.evaluate(() => window.scrollTo(0, document.querySelector('.pains').offsetTop + 200));
      await sleep(400);
      check(
        `${tag}: con el banner abierto la barra fija no aparece`,
        !(await p2.locator('[data-sticky]').evaluate((e) => e.classList.contains('is-visible'))),
      );
      await c2.close();
    }
  }

  // Accesibilidad con axe en todas las páginas.
  for (const [w, h, touch] of [
    [390, 844, true],
    [1440, 900, false],
  ]) {
    for (const path of PAGES) {
      for (const withBanner of [false, true]) {
        const ctx = await newContext(w, h, touch, !withBanner);
        // /gracias abre WhatsApp al cabo de 1 s: se responde con un 204 (sin contenido), así el
        // navegador se queda en la página y axe la puede analizar entera.
        await ctx.route('https://wa.me/**', (route) => route.fulfill({ status: 204 }));
        const page = await ctx.newPage();
        await page.goto(`${SITE}${path}`, { waitUntil: 'networkidle' });
        if (path === '/') await loadAll(page);
        let axe = new AxeBuilder({ page }).withTags([
          'wcag2a',
          'wcag2aa',
          'wcag21a',
          'wcag21aa',
          'best-practice',
        ]);
        // /gracias (solo sin JS) abre WhatsApp con <meta http-equiv="refresh"> al cabo de 1 s, tal
        // y como pide el brief: es la redirección al destino que la usuaria acaba de pedir, no una
        // recarga de contenido. Es la única regla excluida, y solo en esa página.
        if (path === '/gracias') axe = axe.disableRules(['meta-refresh']);
        const res = await axe.analyze();
        const v = res.violations.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes[0]?.target}`);
        check(
          `axe ${engineName} ${w}x${h} ${path}${withBanner ? ' con banner' : ''}: 0 violaciones`,
          v.length === 0,
          v.join(' | '),
        );
        await ctx.close();
      }
    }
  }
} catch (error) {
  check('El QA terminó sin errores', false, String(error?.stack ?? error));
} finally {
  await browser.close();
  server.kill();
}

const failed = results.filter((r) => !r.ok);
console.log(
  `\n${engineName}: ${results.length - failed.length}/${results.length} comprobaciones correctas.`,
);
process.exit(failed.length ? 1 : 0);
