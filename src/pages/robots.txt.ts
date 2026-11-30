import type { APIRoute } from 'astro';
import { SITE } from '../config/site';

export const prerender = true;

export const GET: APIRoute = () => {
  const lines = SITE.noindex
    ? ['User-agent: *', 'Disallow: /', '']
    : [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        'Disallow: /gracias',
        '',
        `Sitemap: ${SITE.url}/sitemap.xml`,
        '',
      ];
  return new Response(lines.join('\n'), {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
};
