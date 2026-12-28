// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

declare module 'virtual:search-pages' {
  /** The pages the build writes as HTML files; `canonical` is the address one stands for. */
  const pages: { url: string; part: string | null; canonical?: string }[];
  export default pages;
}

declare module 'virtual:docs' {
  import type { DocsManifest } from '@shared/types';
  const manifest: DocsManifest;
  export default manifest;
}
