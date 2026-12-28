// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** /sitemap.xml (the list of its parts, `/sitemap-<part>.xml`) and /robots.txt. */
import { SITE } from './generate/index.ts';
import { type SearchPage, SITEMAP_PARTS } from './search-pages.ts';

const XML = '<?xml version="1.0" encoding="UTF-8"?>\n';
const NAMESPACE = 'http://www.sitemaps.org/schemas/sitemap/0.9';

const escape = (url: string) => url.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const location = (path: string) => `<loc>${escape(SITE + path)}</loc>`;

/** Each sitemap file by its name. */
export function sitemaps(pages: SearchPage[]): Map<string, string> {
  const files = new Map<string, string>();
  const index: string[] = [];
  for (const part of SITEMAP_PARTS) {
    const urls = pages.filter((page) => page.part === part).map((page) => `<url>${location(page.url)}</url>`);
    if (!urls.length) continue;
    files.set(`sitemap-${part}.xml`, `${XML}<urlset xmlns="${NAMESPACE}">\n${urls.join('\n')}\n</urlset>\n`);
    index.push(`<sitemap>${location(`/sitemap-${part}.xml`)}</sitemap>`);
  }
  files.set('sitemap.xml', `${XML}<sitemapindex xmlns="${NAMESPACE}">\n${index.join('\n')}\n</sitemapindex>\n`);
  return files;
}

export const ROBOTS = `User-agent: *\nAllow: /\nDisallow: /content/\n\nSitemap: ${SITE}/sitemap.xml\n`;
