// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The docs' data files: the manifest the build puts in the bundle, and the hashed files it names. */
import { useQuery } from '@tanstack/react-query';
import manifest from 'virtual:docs';
import type { DocsManifest } from '@shared/types';

export { manifest };

/** Fetches one of the docs' data files (hashed, so it never changes under its address). */
export async function fetchDocFile<T>(name: string): Promise<T> {
  const address = (manifest as DocsManifest).files[name];
  if (!address) throw new Error(`No docs data named ${name}`);
  const response = await fetch(address);
  if (!response.ok) throw new Error(`Loading ${name} failed (${response.status})`);
  return (await response.json()) as T;
}

/** How long an unused data file stays in memory: 30 minutes. */
const FILE_CACHE_MS = 30 * 60_000;

/** A data file's query: the hook's, and the prefetch a route starts before its page has loaded. */
export function docFileQuery<T>(name: string | null) {
  return {
    queryKey: ['docs-file', name],
    queryFn: () => fetchDocFile<T>(name!),
    enabled: !!name && name in manifest.files,
    staleTime: Infinity,
    gcTime: FILE_CACHE_MS,
    retry: 1,
  };
}

export function useDocFile<T>(name: string | null) {
  return useQuery(docFileQuery<T>(name));
}
