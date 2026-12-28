// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * The natives database: 6,829 entries. The list loads one compact index (name, domain, hash,
 * confidence, flags) and draws only the rows on screen; a native's own page loads its domain's
 * file. Filters live in the address, so a filtered list can be shared.
 */
export { callForms } from './call-forms';
export { NativeDomainPage } from './domain-page';
export { NativesPage } from './list';
export { NativePage } from './page';
