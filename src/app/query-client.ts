// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The one query cache: the pages read from it, and the routes fill it before their pages load. */
import { QueryClient } from '@tanstack/react-query';
import { isClientError } from '@/lib/api';

/** How long fetched data counts as fresh. */
const STALE_MS = 15_000;
/** Retries of a failed request that is not a client error. */
const RETRIES = 2;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: STALE_MS,
      refetchOnWindowFocus: false,
      retry: (count, error) => !isClientError(error) && count < RETRIES,
    },
  },
});
