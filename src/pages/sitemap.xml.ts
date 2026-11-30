/** sitemap.xml: solo si la web es indexable (SITE.noindex = false). Solo la home (los legales van con noindex). */
import type { APIRoute } from 'astro';
import { SITE } from '../config/site';

export const prerender = true;

const PAGES = ['/'];

export const GET: APIRoute = () => {
  if (SITE.noindex) return new Response('Not found', { status: 404 });
  const urls = PAGES.map(
    (p) => `  <url><loc>${p === '/' ? `${SITE.url}/` : `${SITE.url}${p}`}</loc></url>`,
  ).join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'content-type': 'application/xml; charset=utf-8' } },
  );
};
