// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** What the natives' pages show beside a native: how sure its name is, and the data's credit. */

import { Badge } from '@/ui/badge';
import { confidenceTone } from '@/data/natives';

export function ConfidenceBadge({ confidence }: { confidence: string }) {
  const { tone, label } = confidenceTone(confidence);
  return (
    <Badge tone={tone} title={`How the name is known: ${confidence}`}>
      {label}
    </Badge>
  );
}

/**
 * The credit the native data's license asks for (CC BY 4.0), on every page that shows it. The
 * Licenses and credits page says the same.
 */
export function NativeDataCredit() {
  return (
    <p className="mt-6 text-caption text-fg-4">
      Native data: “NativeDB for Xbox build 1.0.2.1, ScriptHook VI contributors”, under{' '}
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="hover:text-fg-3 hover:underline">
        CC BY 4.0
      </a>
      ; changed by ROME VI: reduced to these columns, with names added from VISE and gta6-hash-database (MIT License). This data is under CC BY 4.0 too.
    </p>
  );
}
