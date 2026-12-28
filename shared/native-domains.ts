// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The address of the page that lists every native of a domain: `/natives/domain/vehicle`. */
export function nativeDomainUrl(domain: string) {
  return `/natives/domain/${domain.toLowerCase()}`;
}
