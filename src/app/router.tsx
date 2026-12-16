// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { createBrowserRouter, Navigate, useLocation, type LoaderFunctionArgs, type RouteObject } from 'react-router';
import { prefetchClass, prefetchGuide, prefetchNative, prefetchNatives, prefetchReference } from './prefetch';

type Load = () => Promise<{ Component: React.ComponentType }>;

/**
 * A page: its own chunk, loaded when first visited (the first load only carries the frame).
 * `prefetch` starts the page's data at the same time, so the data file does not wait for the
 * page's code; the page then finds it in the query cache.
 */
const page = (path: string, load: Load, prefetch?: (args: LoaderFunctionArgs) => void): RouteObject => ({
  path,
  lazy: load,
  ...(prefetch && {
    loader: (args: LoaderFunctionArgs) => {
      prefetch(args);
      return null;
    },
  }),
});

/**
 * An old address under /docs: the same page at the root (`/docs/owners/install` →
 * `/owners/install`). Vercel answers these with a 308 first (vercel.json); this covers
 * development and links followed inside the site.
 */
function OutOfDocs() {
  const { pathname, search, hash } = useLocation();
  const path = pathname.replace(/^\/docs(?=\/|$)/, '') || '/';
  return <Navigate replace to={`${path}${search}${hash}`} />;
}

const guide: Load = () => import('@/features/guides/guide-page').then((m) => ({ Component: m.GuidePage }));

/** The site's routes: exported for the tests. */
export const routes: RouteObject[] = [
  { path: '/docs/*', element: <OutOfDocs /> },
  { path: '/docs', element: <OutOfDocs /> },
  {
    path: '/',
    lazy: () => import('@/layout/docs-layout').then((m) => ({ Component: m.DocsLayout })),
    children: [
      { index: true, lazy: guide, loader: () => (prefetchGuide(''), null) },
      page('reference', () => import('@/features/reference/home').then((m) => ({ Component: m.ReferenceHome }))),
      page('reference/:kind', () => import('@/features/reference/kind-page').then((m) => ({ Component: m.ReferenceKind })), ({ params }) => params.kind !== 'class' && prefetchReference()),
      page('reference/class/:name', () => import('@/features/reference/class-page').then((m) => ({ Component: m.ClassPageRoute })), ({ params }) => prefetchClass(params.name ?? '')),
      page('reference/:kind/:name', () => import('@/features/reference/entry-view').then((m) => ({ Component: m.ReferenceEntry })), () => prefetchReference()),
      page('natives', () => import('@/features/natives/list').then((m) => ({ Component: m.NativesPage })), () => prefetchNatives()),
      page('natives/:name', () => import('@/features/natives/page').then((m) => ({ Component: m.NativePage })), ({ params }) => prefetchNative(params.name ?? '')),
      page('catalog', () => import('@/features/catalog/home').then((m) => ({ Component: m.CatalogHome }))),
      page('catalog/:kind', () => import('@/features/catalog/kind-page').then((m) => ({ Component: m.CatalogKindPage }))),
      page('catalog/:kind/:name', () => import('@/features/catalog/entry-page').then((m) => ({ Component: m.CatalogEntryPage }))),
      page('*', guide, ({ params }) => prefetchGuide(params['*'] ?? '')),
    ],
  },
];

export const router = createBrowserRouter(routes);
