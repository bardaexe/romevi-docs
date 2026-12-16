// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useDocFile } from '@/data/files';
import { useNatives } from '@/data/natives';
import { prefetchClass, prefetchNative } from './prefetch';
import { queryClient } from './query-client';

vi.mock('virtual:docs', () => ({
  default: {
    home: {},
    audiences: [],
    extra: [],
    referenceKinds: [],
    natives: {},
    classes: [{ name: 'Player', kind: 'class', sides: [], summary: '', extends: null, file: 'class/Player.json', counts: {} }],
    files: { 'class/Player.json': '/docs-data/class-Player.abc.json', 'natives-index.json': '/docs-data/natives-index.abc.json', 'natives/Entity.json': '/docs-data/natives-Entity.abc.json' },
  },
}));

const BODIES: Record<string, unknown> = {
  '/docs-data/class-Player.abc.json': { name: 'Player' },
  '/docs-data/natives-index.abc.json': { domains: ['Entity'], confidences: ['traced'], rows: [['GET_ENTITY_HEALTH', 0, '000000000000000A', 0, 0, '']] },
  '/docs-data/natives-Entity.abc.json': [{ name: 'GET_ENTITY_HEALTH' }],
};

function stubFetch() {
  const fetch = vi.fn(async (address: string) => new Response(JSON.stringify(BODIES[address]), { status: 200 }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

function ClassName() {
  const { data } = useDocFile<{ name: string }>('class/Player.json');
  return <p>{data?.name ?? 'loading'}</p>;
}

function NativeDomain() {
  const natives = useNatives();
  const file = useDocFile<{ name: string }[]>(natives.data ? 'natives/Entity.json' : null);
  return <p>{file.data?.[0]?.name ?? 'loading'}</p>;
}

describe("a route's prefetch", () => {
  it('starts the page’s data file, which the page then finds: one request', async () => {
    const fetch = stubFetch();
    prefetchClass('Player');
    expect(fetch).toHaveBeenCalledTimes(1);
    render(
      <QueryClientProvider client={queryClient}>
        <ClassName />
      </QueryClientProvider>,
    );
    expect(await screen.findByText('Player')).toBeDefined();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith('/docs-data/class-Player.abc.json');
  });

  it('loads the natives’ index, then the named native’s domain, each once', async () => {
    const fetch = stubFetch();
    prefetchNative('Native.Entity.GET_ENTITY_HEALTH');
    render(
      <QueryClientProvider client={queryClient}>
        <NativeDomain />
      </QueryClientProvider>,
    );
    expect(await screen.findByText('GET_ENTITY_HEALTH')).toBeDefined();
    expect(fetch.mock.calls.map(([address]) => address).sort()).toEqual(['/docs-data/natives-Entity.abc.json', '/docs-data/natives-index.abc.json']);
  });

  it('asks for nothing when the class is not in the docs', () => {
    const fetch = stubFetch();
    prefetchClass('Nope');
    expect(fetch).not.toHaveBeenCalled();
  });
});
