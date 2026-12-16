// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * The docs' data as part of the Vite build: Vite glue only. `virtual:docs` is the manifest
 * (sidebar, the data files' and groups' addresses); the data files are emitted at their
 * addresses (./addresses.ts), plus /sitemap.xml and /robots.txt (./sitemap.ts) and what the
 * portal API reads (./api-bundle.ts). In development they are served from memory and made again
 * when content/ or pages/ change.
 */
import { fileURLToPath } from 'node:url';
import type { Plugin, ViteDevServer } from 'vite';
import { build, type Built } from './addresses.ts';
import { type ApiBundle, apiBundle } from './api-bundle.ts';
import { Files } from './files.ts';
import { generate } from './generate/index.ts';
import { ROBOTS, sitemap } from './sitemap.ts';

const VIRTUAL = 'virtual:docs';
const RESOLVED = `\0${VIRTUAL}`;

const contentDir = fileURLToPath(new URL('../content', import.meta.url));
const pagesDir = fileURLToPath(new URL('../pages', import.meta.url));

export function docsData(): Plugin {
  let current: Built | undefined;
  let bundle: ApiBundle | undefined;
  // content/ and pages/ are read once for both; read again after a change (development).
  let files: Files | undefined;
  const read = () => (files ??= new Files());
  const get = () => (current ??= build(generate(contentDir, pagesDir, read())));
  const getBundle = () => (bundle ??= apiBundle(contentDir, pagesDir, read()));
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
      for (const warning of generated.warnings) this.warn(warning);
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
        const root = (directory: string) => directory.replace(/\\/g, '/').replace(/\/$/, '').toLowerCase() + '/';
        if (!path.startsWith(root(contentDir)) && !path.startsWith(root(pagesDir))) return;
        current = undefined;
        bundle = undefined;
        files = undefined;
        const module = server.moduleGraph.getModuleById(RESOLVED);
        if (module) server.moduleGraph.invalidateModule(module);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('change', changed);
      server.watcher.on('add', changed);
      server.middlewares.use((request, response, next) => {
        const url = request.url?.split('?')[0] ?? '';
        let body: string | undefined;
        if (url === '/sitemap.xml') body = sitemap(get().generated.urls);
        else if (url === '/robots.txt') body = ROBOTS;
        else if (url.startsWith('/docs-data/')) body = get().served.get(url);
        else if (url === '/content/version.json') body = getBundle().index;
        else if (url === getBundle().file) body = getBundle().json;
        if (body === undefined) return next();
        response.setHeader('Content-Type', url.endsWith('.json') ? 'application/json' : url.endsWith('.xml') ? 'application/xml' : 'text/plain');
        response.end(body);
      });
    },
  };
}
