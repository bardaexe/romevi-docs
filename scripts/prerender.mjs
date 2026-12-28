// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * The last step of `npm run build`: writes the pages of docs-build/search-pages.ts as HTML files
 * into dist/ (`owners/install.html` answers /owners/install), each with its own title,
 * description, address and share tags. Also:
 *
 *   app.html   the site without a page in it, "noindex": every other address under /natives,
 *              /catalog and /reference opens from it (vercel.json)
 *   404.html   what any address the site does not have answers
 *
 *   node scripts/prerender.mjs
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const SCRIPT = join(ROOT, 'node_modules', '.prerender', 'prerender.js');
const SITE = 'https://docs.romevi.net';
const PICTURE = `${SITE}/og.png`;

const HEAD = /<!--page-->[\s\S]*?<!--\/page-->/;
const BODY = '<div id="root"></div>';

const shell = readFileSync(join(DIST, 'index.html'), 'utf8');
if (!HEAD.test(shell) || !shell.includes(BODY)) throw new Error('index.html lost its <!--page--> part or its #root');

/** The two fonts every page is set in, asked for at once: text drawn before they come moves when they do. */
const fonts = readdirSync(join(DIST, 'assets'))
  .filter((name) => /^(?:inter|schibsted-grotesk)-latin-wght-normal-.*\.woff2$/.test(name))
  .map((name) => `<link rel="preload" href="/assets/${name}" as="font" type="font/woff2" crossorigin />`);
if (fonts.length !== 2) throw new Error(`expected two fonts to load first, found ${fonts.length}`);

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The page's place in the site, as search results show it above the title. */
function breadcrumbs(meta) {
  const steps = meta.crumbs.filter((crumb, i) => crumb.to || i === meta.crumbs.length - 1);
  if (steps.length < 2) return [];
  const data = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: steps.map((crumb, i) => ({ '@type': 'ListItem', position: i + 1, name: crumb.label, item: SITE + (crumb.to ?? meta.path) })),
  };
  return [`<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`];
}

function head(meta, { canonical = meta.path, hidden = false } = {}) {
  const address = SITE + canonical;
  return [
    ...fonts,
    `<title>${escape(meta.title)}</title>`,
    ...(meta.description ? [`<meta name="description" content="${escape(meta.description)}" />`] : []),
    ...(hidden ? ['<meta name="robots" content="noindex" />'] : [`<link rel="canonical" href="${escape(address)}" />`, `<meta property="og:url" content="${escape(address)}" />`]),
    '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="ROME VI" />',
    `<meta property="og:title" content="${escape(meta.title)}" />`,
    ...(meta.description ? [`<meta property="og:description" content="${escape(meta.description)}" />`] : []),
    `<meta property="og:image" content="${PICTURE}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    ...(hidden ? [] : breadcrumbs(meta)),
  ].join('\n    ');
}

function write(name, headHtml, body) {
  const path = join(DIST, `${name}.html`);
  mkdirSync(dirname(path), { recursive: true });
  // Replacements are functions: a `$` in a page stays a `$`.
  writeFileSync(path, shell.replace(HEAD, () => headHtml).replace(BODY, () => body));
}

// The pages fetch their data from the site: here, from the files just built.
globalThis.fetch = async (address) => {
  const path = decodeURIComponent(new URL(address, SITE).pathname);
  return new Response(readFileSync(join(DIST, path)));
};

const { pages, render } = await import(pathToFileURL(SCRIPT).href);
const problems = [];
const titles = new Map();
for (const page of pages) {
  const { html, meta } = await render(page.url);
  if (!meta.title || !meta.path || html.includes('aria-busy="true" aria-label="Loading"')) problems.push(`${page.url}: not rendered`);
  if (page.part) titles.set(meta.title, [...(titles.get(meta.title) ?? []), page.url]);
  write(page.url === '/' ? 'index' : decodeURIComponent(page.url.slice(1)), head(meta, page), `<div id="root">${html}</div>`);
}
for (const [title, urls] of titles) if (urls.length > 1) console.warn(`The title "${title}" is used ${urls.length} times: ${urls.slice(0, 4).join(', ')}`);
if (problems.length) throw new Error(problems.join('\n'));

const site = { title: 'ROME VI Docs', description: 'Guides for running a GTA VI server with ROME VI, the scripting reference, the natives and the game catalog.', path: '/', crumbs: [] };
const links = [['/', 'Home'], ['/reference', 'Reference'], ['/natives', 'Game natives'], ['/catalog', 'Game catalog']].map(([url, label]) => `<li><a href="${url}">${label}</a></li>`).join('');
write('app', head(site, { hidden: true }), `${BODY}\n    <noscript><main class="px-6 py-12 text-body text-fg-2"><p>This page needs JavaScript.</p><ul class="mt-4 list-disc ps-5 underline">${links}</ul></main></noscript>`);
const missing = await render('/404');
write('404', head(missing.meta, { hidden: true }), `<div id="root">${missing.html}</div>`);
console.log(`${pages.length} pages written as HTML`);
// The query cache's timers would keep the process alive.
process.exit(0);
