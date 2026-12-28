// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { Navigate, useLocation, type LoaderFunctionArgs, type RouteObject } from 'react-router';
import { prefetchCatalogEntry, prefetchCatalogKind } from './prefetch-catalog';
import { prefetchClass, prefetchFile, prefetchGuide, prefetchNative, prefetchNatives, prefetchReference } from './prefetch';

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

const guide: Load = () => import('@/features/guides/guide-page').then((routeModule) => ({ Component: routeModule.GuidePage }));

/** The site's routes: exported for the tests. */
export const routes: RouteObject[] = [
  { path: '/docs/*', element: <OutOfDocs /> },
  { path: '/docs', element: <OutOfDocs /> },
  {
    path: '/',
    lazy: () => import('@/layout/docs-layout').then((routeModule) => ({ Component: routeModule.DocsLayout })),
    children: [
      { index: true, lazy: guide, loader: () => (prefetchGuide(''), null) },
      page('reference', () => import('@/features/reference/home').then((routeModule) => ({ Component: routeModule.ReferenceHome }))),
      page('reference/:kind', () => import('@/features/reference/kind-page').then((routeModule) => ({ Component: routeModule.ReferenceKind })), ({ params }) => params.kind !== 'class' && prefetchReference()),
      page('reference/class/:name', () => import('@/features/reference/class-page').then((routeModule) => ({ Component: routeModule.ClassPageRoute })), ({ params }) => prefetchClass(params.name ?? '')),
      page('reference/:kind/:name', () => import('@/features/reference/entry-view').then((routeModule) => ({ Component: routeModule.ReferenceEntry })), () => prefetchReference()),
      page('natives', () => import('@/features/natives/list').then((routeModule) => ({ Component: routeModule.NativesPage })), () => prefetchNatives()),
      page('natives/values', () => import('@/features/natives/values').then((routeModule) => ({ Component: routeModule.ValueListsPage })), () => prefetchFile('values-index.json')),
      page('natives/values/:id', () => import('@/features/natives/value-list').then((routeModule) => ({ Component: routeModule.ValueListPage })), ({ params }) => prefetchFile(`values/${params.id}.json`)),
      page('natives/:name', () => import('@/features/natives/page').then((routeModule) => ({ Component: routeModule.NativePage })), ({ params }) => prefetchNative(params.name ?? '')),
      page('natives/domain/:domain', () => import('@/features/natives/domain-page').then((routeModule) => ({ Component: routeModule.NativeDomainPage })), () => prefetchNatives()),
      page('catalog', () => import('@/features/catalog/home').then((routeModule) => ({ Component: routeModule.CatalogHome }))),
      page('catalog/:kind', () => import('@/features/catalog/kind-page').then((routeModule) => ({ Component: routeModule.CatalogKindPage })), ({ params, request }) => prefetchCatalogKind(params.kind ?? '', request.url)),
      page('catalog/:kind/:name', () => import('@/features/catalog/entry-page').then((routeModule) => ({ Component: routeModule.CatalogEntryPage })), ({ params }) => prefetchCatalogEntry(params.kind ?? '', params.name ?? '')),
      page('*', guide, ({ params }) => prefetchGuide(params['*'] ?? '')),
    ],
  },
];
