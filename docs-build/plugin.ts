// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * The docs' data as part of the Vite build. `virtual:docs` is the manifest (sidebar, the data
 * files' and groups' addresses); the data files are written to /docs-data/<name>.<hash>.json
 * and a group's files to /docs-data/<group>.<hash>/<path> (one hash for the whole group, so the
 * manifest carries one address per group), each cached for good, plus /sitemap.xml and
 * /robots.txt. In development they are served from memory and made again when content/ or
 * pages/ change.
 *
 * It also publishes what the portal API reads (its MCP server and the catalog search):
 * /content/version.json names /content/api.<version>.json, which holds the synced files as
 * they are (see `apiBundle`).
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin, ViteDevServer } from 'vite';
import { generate, SITE, type Generated } from './generate.ts';

const VIRTUAL = 'virtual:docs';
const RESOLVED = `\0${VIRTUAL}`;

const contentDir = fileURLToPath(new URL('../content', import.meta.url));
const pagesDir = fileURLToPath(new URL('../pages', import.meta.url));

interface Built {
  generated: Generated;
  /** Address → body. */
  served: Map<string, string>;
  addresses: Record<string, string>;
  groups: Record<string, string>;
}

/** A group's hash: of every file's path and JSON, in path order. */
export function groupHash(files: Map<string, string>) {
  const hash = createHash('sha256');
  for (const name of [...files.keys()].sort()) hash.update(name).update('\0').update(files.get(name)!).update('\0');
  return hash.digest('hex').slice(0, 10);
}

function markdownFiles(dir: string, prefix = ''): [string, string][] {
  if (!existsSync(dir)) return [];
  const out: [string, string][] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (entry.isDirectory()) out.push(...markdownFiles(join(dir, entry.name), `${prefix}${entry.name}/`));
    else if (entry.name.endsWith('.md')) out.push([`${prefix}${entry.name}`, readFileSync(join(dir, entry.name), 'utf8').replace(/\r\n/g, '\n')]);
  }
  return out;
}

const optional = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : null);

/**
 * What the portal API reads: the guides and the site's own pages as Markdown, and the sidebar,
 * the reference, the sync's record and the catalog as the files' text. `version` is the hash of
 * all of it; the API polls /content/version.json and fetches the file it names when it changes.
 */
export function apiBundle(content = contentDir, pages = pagesDir) {
  const body = {
    guides: markdownFiles(join(content, 'site')),
    pages: markdownFiles(pages),
    nav: optional(join(content, 'nav.json')),
    reference: optional(join(content, 'romevi-api.json')),
    source: optional(join(content, 'SOURCE.json')),
    catalog: optional(join(content, 'catalog', 'catalog.json')),
    objects: optional(join(content, 'catalog', 'objects.txt')),
    object_keys: optional(join(content, 'catalog', 'objects-keys.json')),
  };
  const json = JSON.stringify(body);
  const version = createHash('sha256').update(json).digest('hex').slice(0, 16);
  const file = `/content/api.${version}.json`;
  return { version, file, json: JSON.stringify({ version, ...body }), index: JSON.stringify({ version, file }) };
}

export function build(generated = generate(contentDir, pagesDir)): Built {
  const served = new Map<string, string>();
  const addresses: Record<string, string> = {};
  for (const [name, json] of generated.files) {
    const hash = createHash('sha256').update(json).digest('hex').slice(0, 10);
    const address = `/docs-data/${name.replace(/\.json$/, '').replace(/\//g, '-')}.${hash}.json`;
    served.set(address, json);
    addresses[name] = address;
  }
  const groups: Record<string, string> = {};
  for (const [name, files] of generated.groups) {
    const base = `/docs-data/${name}.${groupHash(files)}`;
    for (const [path, json] of files) served.set(`${base}/${path}`, json);
    groups[name] = base;
  }
  return { generated, served, addresses, groups };
}

function sitemap(urls: string[]) {
  const escape = (u: string) => u.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `<url><loc>${escape(SITE + u)}</loc></url>`)
    .join('\n')}\n</urlset>\n`;
}

const ROBOTS = `User-agent: *\nAllow: /\nDisallow: /content/\n\nSitemap: ${SITE}/sitemap.xml\n`;

export function docsData(): Plugin {
  let current: Built | undefined;
  let bundle: ReturnType<typeof apiBundle> | undefined;
  const get = () => (current ??= build());
  const getBundle = () => (bundle ??= apiBundle());
  return {
    name: 'romevi-docs-data',
    resolveId(id) {
      return id === VIRTUAL ? RESOLVED : undefined;
    },
    load(id) {
      if (id !== RESOLVED) return;
      const { generated, addresses, groups } = get();
      return `export default ${JSON.stringify({ ...generated.manifest, files: addresses, groups })};`;
    },
    buildStart() {
      const { generated } = get();
      for (const w of generated.warnings) this.warn(w);
    },
    generateBundle() {
      const { served, generated } = get();
      for (const [address, json] of served) this.emitFile({ type: 'asset', fileName: address.slice(1), source: json });
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(generated.urls) });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: ROBOTS });
      const api = getBundle();
      this.emitFile({ type: 'asset', fileName: 'content/version.json', source: api.index });
      this.emitFile({ type: 'asset', fileName: api.file.slice(1), source: api.json });
    },
    configureServer(server: ViteDevServer) {
      server.watcher.add([contentDir, pagesDir]);
      const changed = (file: string) => {
        const path = file.replace(/\\/g, '/').toLowerCase();
        const root = (dir: string) => dir.replace(/\\/g, '/').replace(/\/$/, '').toLowerCase() + '/';
        if (!path.startsWith(root(contentDir)) && !path.startsWith(root(pagesDir))) return;
        current = undefined;
        bundle = undefined;
        const module = server.moduleGraph.getModuleById(RESOLVED);
        if (module) server.moduleGraph.invalidateModule(module);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('change', changed);
      server.watcher.on('add', changed);
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?')[0] ?? '';
        let body: string | undefined;
        if (url === '/sitemap.xml') body = sitemap(get().generated.urls);
        else if (url === '/robots.txt') body = ROBOTS;
        else if (url.startsWith('/docs-data/')) body = get().served.get(url);
        else if (url === '/content/version.json') body = getBundle().index;
        else if (url === getBundle().file) body = getBundle().json;
        if (body === undefined) return next();
        res.setHeader('Content-Type', url.endsWith('.json') ? 'application/json' : url.endsWith('.xml') ? 'application/xml' : 'text/plain');
        res.end(body);
      });
    },
  };
}
