// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { Toaster } from 'sonner';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { pageReady } from './page-ready';
import { queryClient } from './query-client';
import { routes } from './router';
import '../index.css';

// Vercel's Web Analytics and Speed Insights: only on a Vercel build (vite.config.ts).
const onVercel = import.meta.env.VITE_ON_VERCEL === '1';

const router = createBrowserRouter(routes);

const root = document.getElementById('root');
if (!root) throw new Error('missing #root');

/** The site, in place of what stands in the page. */
function mount(root: HTMLElement) {
  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <Toaster
          theme="dark"
          position="bottom-right"
          offset={24}
          // Phones: clear of the home indicator and the rounded corners.
          mobileOffset={{ bottom: 'calc(16px + env(safe-area-inset-bottom))', left: 'max(16px, env(safe-area-inset-left))', right: 'max(16px, env(safe-area-inset-right))' }}
          gap={8}
          visibleToasts={4}
          containerAriaLabel="Notifications"
        />
        {onVercel && (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        )}
      </QueryClientProvider>
    </StrictMode>,
  );
}

// Most pages come as finished HTML (src/app/prerender.tsx). It stays until the site can show the
// same page at once: its code and its data are there.
if (root.hasChildNodes()) void pageReady(router, queryClient).then(() => mount(root));
else mount(root);
