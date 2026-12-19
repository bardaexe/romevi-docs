// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import type { CatalogEntry } from '@shared/types';
import { EntryParts, slotsOf } from './parts';

function show(kind: string, entry: CatalogEntry) {
  return render(
    <MemoryRouter>
      <EntryParts kind={kind} entry={entry} />
    </MemoryRouter>,
  );
}

const link = (name: string) => screen.getByRole('link', { name });

afterEach(cleanup);

describe('the parts of an entry', () => {
  it('lists the weapon specs that take an attachment and what a kit holds, each linked', () => {
    show('weapon_attachments', { name: 'weaponkit_example', hash: '0x00000001', fits: ['weaponspec_example'], contents: ['weaponmod_example_sight'] });
    expect(link('weaponspec_example').getAttribute('href')).toBe('/catalog/weapon_specs/weaponspec_example');
    expect(link('weaponmod_example_sight').getAttribute('href')).toBe('/catalog/weapon_attachments/weaponmod_example_sight');
  });

  it('says when no weapon spec lists an attachment, and how many vehicles carry a common part', () => {
    show('weapon_attachments', { name: 'weapondeco_example', hash: '0x00000002' });
    expect(screen.getByText(/No weapon spec lists it/)).toBeTruthy();
    cleanup();
    show('vehicle_parts', { name: 'part_example', hash: '0x00000003', stats: { Vehicles: 140 } });
    expect(screen.getByText('140 vehicles carry it: too many to list.')).toBeTruthy();
  });

  it('shows a vehicle’s upgrades by slot and family, and its parts by slot', () => {
    show('vehicles', {
      name: 'car_example',
      hash: '0x00000004',
      upgrades: { engine: ['engine1', 'engine2'], induction: { turbo: ['turbo_1'], supercharger: ['supercharger_1'] } },
      parts: { wheels: ['wheel_a', '0x0000ABCD'] },
    });
    expect(screen.getByText('engine')).toBeTruthy();
    expect(screen.getByText('induction · turbo')).toBeTruthy();
    expect(link('turbo_1').getAttribute('href')).toBe('/catalog/vehicle_parts/turbo_1');
    // A part known by its key links by the key, as its page's slug.
    expect(link('0x0000ABCD').getAttribute('href')).toBe('/catalog/vehicle_parts/0x0000ABCD');
    expect(screen.getByText(/2 in 1 slots/)).toBeTruthy();
  });

  it('shows nothing of a list row’s counts', () => {
    expect(slotsOf({ parts: 3, slots: 2 })).toBeNull();
    expect(slotsOf({ wheels: ['wheel_a'] })).toEqual({ wheels: ['wheel_a'] });
    const { container } = show('vehicles', { name: 'car_example', hash: '0x00000004', parts: { parts: 3, slots: 2 } });
    expect(container.textContent).toBe('');
  });
});
