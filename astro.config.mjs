// @ts-check
import { defineConfig, envField } from 'astro/config';
import vercel from '@astrojs/vercel';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';

// astro.config se evalúa antes de cargar .env: se lee a mano (Vercel lo pasa por process.env).
const fileEnv = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');
const SITE_URL = (
  process.env.SITE_URL ||
  fileEnv.SITE_URL ||
  'https://www.recuperatucentro.com'
).replace(/\/+$/, '');

export default defineConfig({
  site: SITE_URL,
  output: 'static',
  trailingSlash: 'never',
  build: {
    // Todo el CSS en un archivo externo: sin <style> en línea y CSP más estricta.
    inlineStylesheets: 'never',
  },
  // @astrojs/vercel no admite `astro preview`. Para el QA local (ASTRO_ADAPTER=node) se compila
  // el mismo código con @astrojs/node y se sirve con scripts/qa-server.mjs, que aplica vercel.json.
  adapter:
    process.env.ASTRO_ADAPTER === 'node'
      ? (await import('@astrojs/node')).default({ mode: 'middleware' })
      : vercel(),
  security: {
    // /api/lead hace su propia comprobación de origen (sameOrigin en src/lib/http.ts).
    checkOrigin: false,
  },
  image: {
    // Los anchos que se generan para los srcset.
    breakpoints: [360, 480, 640, 768, 960, 1200, 1600],
  },
  env: {
    schema: {
      GOOGLE_SCRIPT_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      LEAD_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
      LEAD_MOCK: envField.string({ context: 'server', access: 'secret', optional: true }),
      META_CAPI_TOKEN: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Opcional: firma del lead para /api/lead-capi. Sin ella se firma con LEAD_SECRET.
      CAPI_SIGNING_SECRET: envField.string({
        context: 'server',
        access: 'secret',
        optional: true,
      }),
      // Solo en Preview: manda los eventos de la CAPI a "Probar eventos" (nunca en producción).
      META_TEST_EVENT_CODE: envField.string({
        context: 'server',
        access: 'secret',
        optional: true,
      }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      // Nunca incrustar scripts ni recursos como data:/inline: la CSP no necesita 'unsafe-inline'.
      assetsInlineLimit: 0,
      // Un solo CSS para toda la web.
      cssCodeSplit: false,
    },
  },
});
