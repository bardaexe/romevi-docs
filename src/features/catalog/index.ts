// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * The game catalog: every kind (vehicles, weapons, weapon specs, peds, clothing, objects, the
 * blip and marker kinds, and any kind the data adds) as one paged list. Browsing loads the
 * kind's static page files; a query or a filter asks the API, which searches the whole kind.
 * The pages next to the one shown are loaded ahead. Until a catalog is synced the pages say it
 * is coming.
 */
export { CatalogEntryPage } from './entry-page';
export { CatalogHome } from './home';
export { CatalogKindPage } from './kind-page';
