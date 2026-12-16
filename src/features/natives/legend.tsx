// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { Check } from 'lucide-react';
import { Badge } from '@/ui/badge';
import { Prose } from '@/layout/page-parts';
import { manifest } from '@/data/files';

export function Legend() {
  return (
    <section className="mt-10 rounded-lg border border-line p-4 text-secondary text-fg-3">
      <h2 className="mb-2 font-display text-body font-semibold text-fg">How sure the names are</h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        <li className="flex items-start gap-2">
          <Badge tone="ok">Confirmed</Badge> traced in the game, corroborated, or verified
        </li>
        <li className="flex items-start gap-2">
          <Badge tone="accent">Likely</Badge> inferred, from a guide, or reviewed on another build
        </li>
        <li className="flex items-start gap-2">
          <Badge>Proposed</Badge> suggested without proof; the name starts with <code className="font-mono">_</code> and still runs. When a name is proven it changes, and the old one stops working
        </li>
        <li className="flex items-start gap-2">
          <Badge tone="danger">Unnamed</Badge> nobody has named it: refused
        </li>
      </ul>
      <p className="mt-3">
        <Check className="inline size-3.5 text-ok" /> Fully documented: <Prose inline html={manifest.natives.rule} />
      </p>
    </section>
  );
}
