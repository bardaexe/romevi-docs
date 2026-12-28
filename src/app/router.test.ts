// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { matchRoutes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { routes } from './router';

vi.mock('virtual:docs', () => ({ default: { home: {}, audiences: [], extra: [], classes: [], referenceKinds: [], natives: {}, files: {} } }));

/** The route an address ends on, as its path pattern. */
const leaf = (path: string) => {
  const matches = matchRoutes(routes, path)!;
  const last = matches.at(-1)!.route;
  return last.index ? '(index)' : last.path;
};

describe('the routes', () => {
  it('send every address to the same page as before', () => {
    expect(leaf('/')).toBe('(index)');
    expect(leaf('/owners/install')).toBe('*');
    expect(leaf('/reference')).toBe('reference');
    expect(leaf('/reference/class')).toBe('reference/:kind');
    expect(leaf('/reference/command')).toBe('reference/:kind');
    expect(leaf('/reference/class/Player')).toBe('reference/class/:name');
    expect(leaf('/reference/command/ensure')).toBe('reference/:kind/:name');
    expect(leaf('/natives')).toBe('natives');
    expect(leaf('/natives/GET_ENTITY_HEALTH')).toBe('natives/:name');
    expect(leaf('/natives/domain/vehicle')).toBe('natives/domain/:domain');
    expect(leaf('/catalog')).toBe('catalog');
    expect(leaf('/catalog/vehicles')).toBe('catalog/:kind');
    expect(leaf('/catalog/vehicles/adder')).toBe('catalog/:kind/:name');
    expect(leaf('/docs/owners/install')).toBe('/docs/*');
  });

  it('give every page its own chunk', () => {
    const children = routes.find((route) => route.path === '/')!.children!;
    for (const route of children) expect(typeof route.lazy, route.path ?? 'index').toBe('function');
  });
});
