// Cero fugas y cero rastros de plantilla: se ejecuta sobre el build (dist/client).
// npm run qa:build && npm run test:static
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const dist = new URL('../../dist/client/', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, dist), 'utf8');
const pages = () => {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(new URL(dir, dist), { withFileTypes: true })) {
      if (e.isDirectory()) walk(`${dir}${e.name}/`);
      else if (e.name.endsWith('.html')) out.push(`${dir}${e.name}`);
    }
  };
  walk('');
  return out;
};
const SITE_HOSTS = ['recuperatucentro.com', 'www.recuperatucentro.com'];

/** <a href> de la página (sin contar <link> del <head>). */
function anchors(html) {
  return [...html.matchAll(/<a\b[^>]*>/gi)].map((m) => {
    const tag = m[0];
    return {
      tag,
      href: tag.match(/\bhref="([^"]*)"/i)?.[1] ?? '',
      blank: /\btarget="_blank"/i.test(tag),
    };
  });
}
const isExternal = (href) => {
  if (!/^(https?:)?\/\//i.test(href)) return false;
  try {
    return !SITE_HOSTS.includes(new URL(href, 'https://recuperatucentro.com').host);
  } catch {
    return true;
  }
};
const CONTACT_RE =
  /wa\.me|api\.whatsapp|whatsapp:|^tel:|^mailto:|^sms:|instagram\.com|facebook\.com|tiktok\.com|t\.me|youtube\.com/i;
/** Texto visible: sin <script>, <style> ni etiquetas. */
const visibleText = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ');

test('existe el build', () => {
  assert.ok(fs.existsSync(new URL('index.html', dist)), 'ejecuta npm run qa:build antes');
});

for (const page of ['index.html', '404.html']) {
  test(`${page}: ningún enlace externo ni de contacto`, () => {
    const bad = anchors(read(page)).filter((a) => isExternal(a.href) || CONTACT_RE.test(a.href));
    assert.deepEqual(
      bad.map((a) => a.href),
      [],
    );
  });
}

test('ningún HTML lleva wa.me, api.whatsapp.com ni tel: en un href', () => {
  for (const page of pages()) {
    const html = read(page);
    const hrefs = [...html.matchAll(/\bhref="([^"]*)"/gi)].map((m) => m[1]);
    const bad = hrefs.filter((h) => /wa\.me|api\.whatsapp\.com|^tel:|^mailto:/i.test(h));
    assert.deepEqual(bad, [], page);
  }
});

test('la home no contiene wa.me en ningún sitio (solo existe en el JS tras el envío)', () => {
  const html = read('index.html');
  assert.ok(!/wa\.me|api\.whatsapp\.com/i.test(html));
});

test('el número de Lorena solo aparece como texto no clicable', () => {
  const html = read('index.html');
  assert.ok(!/href="[^"]*661\s?86\s?41\s?20/.test(html));
  assert.ok(!/href="[^"]*34661864120/.test(html));
  assert.match(html, /<meta name="format-detection" content="telephone=no, email=no, address=no"/);
});

test('los legales solo enlazan fuera a sitios de referencia (AEPD, Meta, ayuda de navegadores)', () => {
  const allowed = [
    /^https:\/\/www\.aepd\.es\/?$/,
    /^https:\/\/www\.facebook\.com\/privacy\/policy\/?$/,
    /^https:\/\/support\.google\.com\/chrome\//,
    /^https:\/\/support\.apple\.com\/es-es\//,
    /^https:\/\/support\.mozilla\.org\/es\//,
  ];
  for (const page of ['privacidad/index.html', 'cookies/index.html', 'aviso-legal/index.html']) {
    for (const a of anchors(read(page))) {
      if (/^(tel|mailto):/i.test(a.href)) assert.fail(`${page}: enlace de contacto ${a.href}`);
      if (!isExternal(a.href)) continue;
      assert.ok(
        allowed.some((re) => re.test(a.href)),
        `${page}: enlace externo no permitido ${a.href}`,
      );
      assert.ok(a.blank, `${page}: ${a.href} sin target="_blank"`);
    }
  }
});

test('todos los enlaces a los legales se abren en pestaña nueva', () => {
  const bad = [];
  for (const page of pages()) {
    for (const a of anchors(read(page))) {
      if (/^\/(privacidad|cookies|aviso-legal)(#|$)/.test(a.href) && !a.blank)
        bad.push(`${page}: ${a.href}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('todos los CTA de la home llevan al formulario', () => {
  const ctas = anchors(read('index.html')).filter((a) => /\bdata-cta="/.test(a.tag));
  assert.ok(ctas.length >= 9, `hay ${ctas.length} CTA`);
  for (const a of ctas) assert.equal(a.href, '#formulario', a.tag);
  const locations = ctas.map((a) => a.tag.match(/data-cta="([^"]+)"/)[1]);
  for (const loc of [
    'header',
    'hero',
    'pains',
    'method',
    'testimonials',
    'about',
    'forwho',
    'faq',
    'closing',
    'sticky',
  ])
    assert.ok(locations.includes(loc), `falta el CTA ${loc}`);
});

test('ningún texto visible con guiones largos o medios, emojis ni datos pendientes', () => {
  for (const page of pages()) {
    const text = visibleText(read(page));
    assert.ok(!/[—–]/.test(text), `${page}: guion largo o medio`);
    assert.ok(!/\p{Extended_Pictographic}/u.test(text.replace(/[©®™]/g, '')), `${page}: emoji`);
    assert.ok(!/PENDIENTE_/.test(text), `${page}: dato PENDIENTE_ visible`);
  }
  // Tampoco en los atributos visibles (alt, title, aria-label).
  for (const page of pages()) {
    const attrs = [...read(page).matchAll(/\b(?:alt|title|aria-label)="([^"]*)"/g)].map(
      (m) => m[1],
    );
    for (const a of attrs) assert.ok(!/[—–]/.test(a), `${page}: guion en ${a}`);
  }
});

test('sin espacios sueltos antes de un signo de puntuación', () => {
  for (const page of pages()) {
    // Aquí las etiquetas se quitan sin dejar espacio (<em>tuyo</em>. es "tuyo.").
    const text = visibleText(read(page).replace(/<[^>]+>/g, ''));
    const bad = [...text.matchAll(/\p{L}\s+[.,;:](?=\s|$)/gu)].map((m) => m[0]);
    assert.deepEqual(bad, [], page);
  }
});

test('ningún texto menciona a Claude ni a una IA', () => {
  for (const page of pages()) {
    const text = visibleText(read(page));
    assert.ok(!/\bclaude\b|\bchatgpt\b|inteligencia artificial|\bIA\b|\bAI\b/i.test(text), page);
  }
});

test('frases de plantilla prohibidas', () => {
  const bad = [
    /transforma tu vida/i,
    /descubre el poder/i,
    /tu viaje empieza/i,
    /desbloquea tu potencial/i,
    /no es magia, es/i,
    /plazas limitadas<\/span>/i,
  ];
  const text = visibleText(read('index.html'));
  for (const re of bad) assert.ok(!re.test(text), String(re));
});

test('sin script de píxel ni <noscript> de Meta en el HTML', () => {
  for (const page of pages()) {
    const html = read(page);
    assert.ok(!/<noscript[\s\S]*facebook/i.test(html), page);
    assert.ok(!/connect\.facebook\.net\/[^"]*fbevents/i.test(html), page);
  }
});

test('ningún script en línea ejecutable (la CSP no permite unsafe-inline)', () => {
  for (const page of pages()) {
    const inline = [...read(page).matchAll(/<script(?![^>]*\bsrc=)([^>]*)>/g)].filter(
      (m) => !/type="application\/ld\+json"/.test(m[1]),
    );
    assert.equal(inline.length, 0, page);
  }
});

test('el formulario sin JS envía a /api/lead por POST', () => {
  const html = read('index.html');
  assert.match(html, /<form[^>]*id="lead-form"[^>]*action="\/api\/lead"[^>]*method="post"/);
});

test('solo la foto del hero carga con prioridad', () => {
  const html = read('index.html');
  // El árbol del logo del header también carga al momento (pesa 3 KB), pero sin prioridad.
  const eager = [...html.matchAll(/<img\b[^>]*>/g)].filter(
    (m) => /loading="eager"/.test(m[0]) && !/logo__marca/.test(m[0]),
  );
  assert.equal(eager.length, 1);
  assert.match(eager[0][0], /fetchpriority="high"/);
});
