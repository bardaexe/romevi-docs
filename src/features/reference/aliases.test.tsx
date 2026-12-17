// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReferenceEntry } from './entry-view';

vi.mock('virtual:docs', () => ({
  default: {
    home: {},
    audiences: [],
    extra: [],
    classes: [],
    referenceKinds: [],
    natives: {},
    files: {},
    groups: {},
    aliases: {
      'ref:command/hostname': 'ref:command/sv_hostname',
      'ref:event/romevi:playerSpawned': 'ref:hook/Player.OnSpawned',
    },
  },
}));

afterEach(cleanup);

/** Where the router ended up. */
function Where() {
  const { pathname, hash } = useLocation();
  return <output aria-label="where">{`${pathname}${hash}`}</output>;
}

function visit(address: string) {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queries}>
      <MemoryRouter initialEntries={[address]}>
        <Routes>
          <Route path="/reference/class/:name" element={null} />
          <Route path="/reference/:kind/:name" element={<ReferenceEntry />} />
        </Routes>
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  const where = screen.getByLabelText('where').textContent;
  cleanup();
  return where;
}

describe('an old address of the reference', () => {
  it('goes to the page of the id that took its place', () => {
    expect(visit('/reference/command/hostname')).toBe('/reference/command/sv_hostname');
    expect(visit('/reference/event/romevi:playerSpawned')).toBe('/reference/class/Player#hook-OnSpawned');
  });

  it('stays where it is when nothing took its place', () => {
    expect(visit('/reference/event/romevi:world')).toBe('/reference/event/romevi:world');
  });
});
