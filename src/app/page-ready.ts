// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import type { QueryClient } from '@tanstack/react-query';
import type { createBrowserRouter } from 'react-router';

type Router = ReturnType<typeof createBrowserRouter>;

/** Resolves once the first page's code has loaded and the data its route asked for has arrived (or failed). */
export async function pageReady(router: Router, queryClient: QueryClient) {
  if (!router.state.initialized) {
    await new Promise<void>((resolve) => {
      const unsubscribe = router.subscribe((state) => {
        if (!state.initialized) return;
        unsubscribe();
        resolve();
      });
    });
  }
  await new Promise<void>((resolve) => {
    let unsubscribe = () => {};
    // One file can lead to the next (the natives' index, then a domain): look again a moment after the last one.
    const look = () => {
      if (queryClient.isFetching()) return;
      setTimeout(() => {
        if (queryClient.isFetching()) return;
        unsubscribe();
        resolve();
      });
    };
    unsubscribe = queryClient.getQueryCache().subscribe(look);
    look();
  });
}
