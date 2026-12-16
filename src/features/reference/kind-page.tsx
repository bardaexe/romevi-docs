// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** /reference/:kind */

import { useParams } from 'react-router';
import { ClassList } from './class-list';
import { EntryList } from './entry-list';

export function ReferenceKind() {
  const { kind = '' } = useParams();
  if (kind === 'class') return <ClassList />;
  return <EntryList kind={kind} />;
}
