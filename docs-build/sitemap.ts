// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** /sitemap.xml and /robots.txt. */
import { SITE } from './generate/index.ts';

export function sitemap(urls: string[]) {
  const escape = (url: string) => url.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((url) => `<url><loc>${escape(SITE + url)}</loc></url>`)
    .join('\n')}\n</urlset>\n`;
}

export const ROBOTS = `User-agent: *\nAllow: /\nDisallow: /content/\n\nSitemap: ${SITE}/sitemap.xml\n`;
