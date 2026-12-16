// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { generatedContent } from '../../../docs-build/testing/generated';
import type { ClassPage, Native } from '@shared/types';
import { callForms } from '@/features/natives';
import { ClassView } from './class-view';

vi.mock('virtual:docs', () => ({ default: { home: {}, audiences: [], extra: [], classes: [], referenceKinds: [], natives: {}, files: {} } }));

// The site generated from the real content, once for the whole test run.
const generated = generatedContent();
const json = <T,>(name: string): T => JSON.parse(generated.files.get(name)!) as T;

afterEach(cleanup);

describe('a class page', () => {
  it('has every member at its anchor, with its signature and example', () => {
    const player = json<ClassPage>('class/Player.json');
    const { container } = render(
      <MemoryRouter>
        <ClassView classPage={player} />
      </MemoryRouter>,
    );
    for (const member of [...player.properties, ...player.functions, ...player.methods, ...player.hooks]) {
      const section = container.querySelector(`[id="${member.anchor}"]`);
      expect(section, member.id).not.toBeNull();
      expect(section!.textContent).toContain(member.signature);
    }
    expect(container.querySelector('[id="method-GetHealth"] .doc-code')).not.toBeNull();
    expect(container.querySelector('[id="shape-PlayerHit"]')).not.toBeNull();
  });

  it('shows the page’s object and what a class builds on', () => {
    const nui = json<ClassPage>('class/Nui.json');
    const { container } = render(
      <MemoryRouter>
        <ClassView classPage={nui} />
      </MemoryRouter>,
    );
    expect(container.querySelector('[id="page-call"]')!.textContent).toContain('Nui.call(');
    expect(container.querySelector('[id="hook-OnCallback"]')!.textContent).toContain('JavaScript, in the page');
    cleanup();
    const vehicle = render(
      <MemoryRouter>
        <ClassView classPage={json<ClassPage>('class/Vehicle.json')} />
      </MemoryRouter>,
    );
    expect(vehicle.container.querySelector('[id="inherited"]')!.textContent).toContain('Entity');
    expect(vehicle.container.querySelector('a[href="/reference/class/Entity#method-GetPosition"]')).not.toBeNull();
  });
});

describe('a native’s call forms', () => {
  it('are the three of the API, in its domain', () => {
    const health = json<Native[]>('natives/Entity.json').find((native) => native.name === 'GET_ENTITY_HEALTH')!;
    expect(callForms(health).map((form) => form.code)).toEqual([
      'local result = Native.Entity.GET_ENTITY_HEALTH(entity)',
      'player.Native.Entity.GET_ENTITY_HEALTH(entity)',
      'local result = player.Native.Await.Entity.GET_ENTITY_HEALTH(entity)',
    ]);
  });

  it('give Native.Out for what the native writes, and read it back', () => {
    const native: Native = {
      name: 'GET_SOMETHING',
      domain: 'Misc',
      hash: '0x1',
      params: [
        { name: 'ped', type: 'Ped' },
        { name: 'outPosition', type: 'Vector3*' },
      ],
      returns: 'BOOL',
      confidence: 'traced',
      aliases: [],
      refused: null,
      documented: true,
      examples: [],
    };
    const [inGame, send, wait] = callForms(native).map((form) => form.code);
    expect(inGame).toBe("local result, outPosition = Native.Misc.GET_SOMETHING(ped, Native.Out('vector3'))");
    expect(send).toBe("player.Native.Misc.GET_SOMETHING(ped, Native.Out('vector3'))");
    expect(wait).toBe("local result, outPosition = player.Native.Await.Misc.GET_SOMETHING(ped, Native.Out('vector3'))");
  });
});
