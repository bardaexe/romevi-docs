// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { createBrowserRouter, Navigate, useLocation, type RouteObject } from 'react-router';

// Each page is its own chunk, loaded when first visited: the first load only carries the frame.
const page = (path: string, load: () => Promise<{ Component: React.ComponentType }>): RouteObject => ({ path, lazy: load });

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

export const router = createBrowserRouter([
  { path: '/docs/*', element: <OutOfDocs /> },
  { path: '/docs', element: <OutOfDocs /> },
  {
    path: '/',
    lazy: () => import('./docs/layout').then((m) => ({ Component: m.DocsLayout })),
    children: [
      { index: true, lazy: () => import('./docs/pages/guide').then((m) => ({ Component: m.GuidePage })) },
      page('reference', () => import('./docs/pages/reference').then((m) => ({ Component: m.ReferenceHome }))),
      page('reference/:kind', () => import('./docs/pages/reference').then((m) => ({ Component: m.ReferenceKind }))),
      page('reference/class/:name', () => import('./docs/pages/reference').then((m) => ({ Component: m.ClassPageRoute }))),
      page('reference/:kind/:name', () => import('./docs/pages/reference').then((m) => ({ Component: m.ReferenceEntry }))),
      page('natives', () => import('./docs/pages/natives').then((m) => ({ Component: m.NativesPage }))),
      page('natives/:name', () => import('./docs/pages/natives').then((m) => ({ Component: m.NativePage }))),
      page('catalog', () => import('./docs/pages/catalog').then((m) => ({ Component: m.CatalogHome }))),
      page('catalog/:kind', () => import('./docs/pages/catalog').then((m) => ({ Component: m.CatalogKindPage }))),
      page('catalog/:kind/:name', () => import('./docs/pages/catalog').then((m) => ({ Component: m.CatalogEntryPage }))),
      page('*', () => import('./docs/pages/guide').then((m) => ({ Component: m.GuidePage }))),
    ],
  },
]);
