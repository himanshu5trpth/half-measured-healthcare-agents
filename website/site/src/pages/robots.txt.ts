import type { APIRoute } from 'astro';
import siteContent from '../content-in/site.json';
import { withBase } from '../lib/base';

// content/site.json, release.public opens the site to search engines
export const GET: APIRoute = ({ site }) =>
  new Response(
    siteContent.release.public
      ? `User-agent: *\nAllow: /\n\nSitemap: ${new URL(withBase('sitemap-index.xml'), site)}\n`
      : 'User-agent: *\nDisallow: /\n'
  );
