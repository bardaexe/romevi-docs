// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** What a native's parameter takes: its list of values, or the numbers the game's own scripts give it. */

import { Link } from 'react-router';
import { useDocFile } from '@/data/files';
import type { NativeParam, ValueListRow } from '@shared/types';
import { valueListUrl } from '@shared/value-lists';

export function ParameterValues({ parameter }: { parameter: NativeParam }) {
  const { values, seen } = parameter;
  const lists = useDocFile<ValueListRow[]>(values ? 'values-index.json' : null);
  if (values) {
    const title = lists.data?.find((list) => list.id === values.list)?.title ?? values.list;
    return (
      <span className="block">
        Its values:{' '}
        <Link to={valueListUrl(values.list)} className="text-accent-fg hover:underline">
          {title}
        </Link>
        {values.sure === 'concluded' && ' (concluded, not proven)'}
      </span>
    );
  }
  if (!seen) return null;
  return (
    <span className="block text-secondary text-fg-3">
      {seen.kind === 'flags' ? 'Flags' : 'A fixed set of values'}, meaning not known yet. The game’s own scripts give{' '}
      <span className="font-mono">{seen.values.join(', ')}</span>.
    </span>
  );
}
