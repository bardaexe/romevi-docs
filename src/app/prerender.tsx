// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * The site as HTML files, for readers that run no JavaScript: search engines' first look and the
 * cards chat apps make of a link. Built after the site (`vite build --ssr`) and run once by
 * scripts/prerender.mjs, never in a browser. It renders the same routes and pages; what they
 * load comes from the finished build.
 */
import { QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router';
import pages from 'virtual:search-pages';
import { noteRendered, renderedMeta, type RenderedMeta } from '@/layout/meta';
import { queryClient } from './query-client';
import { routes } from './router';

export { pages };

const SITE = 'https://docs.romevi.net';
/** A page's data can lead to more data; more rounds than this means it never ends. */
const ROUNDS_MAX = 6;

const handler = createStaticHandler(routes);

/** Loads what the last rendering asked for and had not. Whether there was anything. */
async function loadAsked() {
  const asked = queryClient
    .getQueryCache()
    .getAll()
    .filter((query) => query.state.status === 'pending' && query.options.queryFn && (query.options as { enabled?: unknown }).enabled !== false);
  await Promise.all(asked.map((query) => query.fetch()));
  return asked.length > 0;
}

/** The page at `path` as HTML, and what it says of itself. */
export async function render(path: string): Promise<{ html: string; meta: RenderedMeta }> {
  const context = await handler.query(new Request(SITE + path));
  if (context instanceof Response) throw new Error(`${path} leads to ${context.headers.get('location')}`);
  const router = createStaticRouter(handler.dataRoutes, context);
  for (let round = 0; round < ROUNDS_MAX; round++) {
    noteRendered({ title: '', description: '', path: '', crumbs: [] });
    const html = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <StaticRouterProvider router={router} context={context} hydrate={false} />
      </QueryClientProvider>,
    );
    if (!(await loadAsked())) return { html, meta: { ...renderedMeta } };
  }
  throw new Error(`${path} never has all its data`);
}
