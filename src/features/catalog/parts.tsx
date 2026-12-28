// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

import { Link } from 'react-router';
import { PartTitle } from '@/layout/page-parts';
import { encodeName } from '@shared/names';
import type { CatalogEntry, CatalogSlots, CatalogSlotsCount, CatalogUpgrades } from '@shared/types';

/*
 * The parts an entry's page lists: a weapon attachment's weapon specs and a kit's contents, a
 * vehicle part's vehicles, a vehicle's upgrades and its parts by slot, a weapon spec's
 * attachments by slot. Every name links to its own page in the catalog.
 */

/** Slot lists opened at first: a short list is shown, a long one waits for a click. */
const OPEN_SLOT_MOST = 12;

/** The full lists by slot, or none when the entry carries only their counts (a list's row). */
export function slotsOf(value: CatalogSlots | CatalogSlotsCount | undefined): CatalogSlots | null {
  if (!value || typeof (value as CatalogSlotsCount).parts === 'number') return null;
  return value as CatalogSlots;
}

/** The entry's page in `kind`: by its name, or by its key for one known by its key only. */
function NameLink({ kind, name }: { kind: string; name: string }) {
  return (
    <Link to={`/catalog/${kind}/${encodeName(name)}`} className="inline-flex h-7 items-center rounded-md border border-line px-2 font-mono text-[13px] text-fg-2 hover:border-line-2 hover:text-accent-fg">
      {name}
    </Link>
  );
}

function NameList({ kind, names }: { kind: string; names: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {names.map((name) => (
        <li key={name}>
          <NameLink kind={kind} name={name} />
        </li>
      ))}
    </ul>
  );
}

/** A weapon attachment's weapon specs and a kit's contents; a vehicle part's vehicles. */
export function FitsAndContents({ kind, entry }: { kind: string; entry: CatalogEntry }) {
  const fitsKind = kind === 'weapon_attachments' ? 'weapon_specs' : kind === 'vehicle_parts' ? 'vehicles' : null;
  if (!fitsKind) return null;
  const vehicles = Number((entry.stats as Record<string, unknown> | undefined)?.Vehicles ?? 0);
  return (
    <>
      <PartTitle id="fits">{fitsKind === 'vehicles' ? 'Carried by' : 'Taken by'}</PartTitle>
      {entry.fits?.length ? (
        <NameList kind={fitsKind} names={entry.fits} />
      ) : (
        <p className="text-secondary text-fg-3">
          {fitsKind === 'vehicles'
            ? `${vehicles.toLocaleString('en')} vehicles carry it: too many to list.`
            : 'No weapon spec lists it. It may fit through a group the game names by hash only.'}
        </p>
      )}
      {entry.contents?.length ? (
        <>
          <PartTitle id="contents">In this kit</PartTitle>
          <NameList kind="weapon_attachments" names={entry.contents} />
        </>
      ) : null}
    </>
  );
}

/** A vehicle's performance parts: each slot, lowest level first; a slot of families by family. */
export function Upgrades({ upgrades }: { upgrades: CatalogUpgrades }) {
  const rows = Object.entries(upgrades).flatMap(([slot, value]) => (Array.isArray(value) ? [[slot, value] as const] : Object.entries(value).map(([family, names]) => [`${slot} · ${family}`, names] as const)));
  return (
    <>
      <PartTitle id="upgrades">Upgrades</PartTitle>
      <p className="mb-3 text-secondary text-fg-3">The performance parts it takes, lowest level first. The last of each is the highest level by its name; the game’s numbers behind the levels are not read yet.</p>
      <div className="doc-table">
        <table>
          <tbody>
            {rows.map(([label, names]) => (
              <tr key={label}>
                <td className="whitespace-nowrap text-fg-3">{label}</td>
                <td className="w-full">
                  <NameList kind="vehicle_parts" names={names} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Names by slot: each slot a fold with its count, a short one open. */
export function BySlot({ id, title, lead, kind, slots }: { id: string; title: string; lead: string; kind: string; slots: CatalogSlots }) {
  const entries = Object.entries(slots);
  const total = entries.reduce((sum, [, names]) => sum + names.length, 0);
  return (
    <>
      <PartTitle id={id}>{title}</PartTitle>
      <p className="mb-3 text-secondary text-fg-3">
        {lead} {total.toLocaleString('en')} in {entries.length.toLocaleString('en')} slots.
      </p>
      <div className="flex flex-col gap-2">
        {entries.map(([slot, names]) => (
          <details key={slot} open={names.length <= OPEN_SLOT_MOST} className="rounded-md border border-line px-3 py-2">
            <summary className="cursor-pointer text-fg-2">
              {slot} <span className="text-caption text-fg-4">({names.length.toLocaleString('en')})</span>
            </summary>
            {/* Not in the page's HTML file while it is folded: some vehicles have thousands. */}
            <div className="mt-2">{(!import.meta.env.SSR || names.length <= OPEN_SLOT_MOST) && <NameList kind={kind} names={names} />}</div>
          </details>
        ))}
      </div>
    </>
  );
}

/** Everything of the above an entry has, in its page's order. */
export function EntryParts({ kind, entry }: { kind: string; entry: CatalogEntry }) {
  const parts = slotsOf(entry.parts);
  const attachments = slotsOf(entry.attachments);
  return (
    <>
      <FitsAndContents kind={kind} entry={entry} />
      {entry.upgrades && Object.keys(entry.upgrades).length > 0 && <Upgrades upgrades={entry.upgrades} />}
      {parts && <BySlot id="parts" title="Parts" lead="Every part its specs carry, by slot; a 0x key is a part whose name is not known." kind="vehicle_parts" slots={parts} />}
      {attachments && <BySlot id="attachments" title="Attachments" lead="The attachments its list takes, by slot." kind="weapon_attachments" slots={attachments} />}
    </>
  );
}
