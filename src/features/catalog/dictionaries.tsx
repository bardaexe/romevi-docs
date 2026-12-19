// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** A clip dictionary's row: its name and hash, and its clips with a line that plays each. */

import { useMemo, useState } from 'react';
import { Badge } from '@/ui/badge';
import { CopyButton } from '@/ui/copy';
import { CopyValue } from '@/layout/page-parts';
import { joaat } from '@shared/hashes';
import type { CatalogDictionaryRow } from '@shared/types';

/** Clips a closed row names before "and N more". */
const CLIPS_PREVIEWED = 6;

/** The line that plays a clip on a player: what the copy button of a clip gives. */
export function playLine(dictionary: string, clip: string) {
  return `player:PlayAnimation('${dictionary}', '${clip}')`;
}

export function DictionaryRow({ row }: { row: CatalogDictionaryRow }) {
  const [open, setOpen] = useState(false);
  const hash = useMemo(() => joaat(row.name), [row.name]);
  const hidden = row.clips.length - CLIPS_PREVIEWED;
  return (
    <li className="flex flex-col gap-2 px-3 py-2.5">
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
        <span className="flex min-w-0 flex-1 items-center gap-1">
          <code className="min-w-0 font-mono text-[13px] break-all text-fg">{row.name}</code>
          <CopyButton value={row.name} label={`Copy ${row.name}`} className="size-7 pointer-coarse:size-10" />
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
          {row.scripts && <Badge tone="accent">In the game’s scripts</Badge>}
          <CopyValue value={hash} label="JOAAT" />
        </span>
      </div>
      {row.clips.length === 0 ? (
        <p className="text-caption text-fg-4">Its clips were not read.</p>
      ) : open ? (
        <ClipList row={row} />
      ) : (
        <p className="text-caption text-fg-3">
          <span className="font-mono">{row.clips.slice(0, CLIPS_PREVIEWED).join(' · ')}</span>
          {hidden > 0 && <> and {hidden.toLocaleString('en')} more</>}{' '}
          <button type="button" onClick={() => setOpen(true)} className="ml-1 text-accent-fg underline decoration-line underline-offset-2 hover:text-fg">
            {row.clips.length === 1 ? 'Show the clip' : `Show the ${row.clips.length.toLocaleString('en')} clips`}
          </button>
        </p>
      )}
    </li>
  );
}

/** Every clip: its name, its hash, and the line that plays it. */
function ClipList({ row }: { row: CatalogDictionaryRow }) {
  return (
    <div>
      <ul className="divide-y divide-line rounded-md border border-line">
        {row.clips.map((clip) => (
          <li key={clip} className="flex flex-col gap-1 px-2.5 py-1.5 sm:flex-row sm:items-center sm:gap-3">
            <code className="min-w-0 flex-1 font-mono text-[12px] break-all text-fg">{clip}</code>
            <span className="flex flex-wrap items-center gap-1.5">
              <CopyValue value={joaat(clip)} label="JOAAT" />
              <span className="inline-flex items-center gap-1 text-caption text-fg-4">
                Play
                <CopyButton value={playLine(row.name, clip)} label={`Copy the line that plays ${clip}`} className="size-7 pointer-coarse:size-10" />
              </span>
            </span>
          </li>
        ))}
      </ul>
      {row.more && <p className="mt-1.5 text-caption text-fg-4">The game’s index lists these first; the dictionary holds more clips.</p>}
    </div>
  );
}
