// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The lists of flags and fixed values: an index, and a file per list with the natives that take it. */
import { refLabel, refUrl } from '../../shared/names.ts';
import type { ValueList, ValueListRow } from '../../shared/types.ts';
import { isInCatalog, valueListUrl } from '../../shared/value-lists.ts';
import type { Context, Json } from './context.ts';

/** List id → the native parameters that take it. */
function usesOf(context: Context): Map<string, ValueList['uses']> {
  const uses = new Map<string, ValueList['uses']>();
  for (const native of context.api.natives.entries) {
    for (const parameter of native.params) {
      if (!parameter.values) continue;
      const { list, sure } = parameter.values;
      if (!uses.has(list)) uses.set(list, []);
      uses.get(list)!.push({ native: native.name, parameter: parameter.name, sure });
    }
  }
  return uses;
}

/** `ref:method/Ped:PlayAnimation` as a link: its name and its address. */
function memberLink(context: Context, id: string) {
  if (!context.ids.has(id)) context.warn(`value lists: no reference entry ${id}`);
  return { name: refLabel(id), url: refUrl(id) };
}

/** Writes values-index.json and values/<id>.json; a list the catalog holds has no file of its own. */
export function writeValueLists(context: Context) {
  const lists: Json[] = context.api.natives.value_lists ?? [];
  if (!lists.length) return;
  const uses = usesOf(context);
  const index: ValueListRow[] = lists.map((list) => ({
    id: list.id,
    title: list.title,
    kind: list.kind,
    about: list.about,
    count: list.values.length,
    named: list.values.filter((value: Json) => value.name).length,
    natives: (uses.get(list.id) ?? []).map((use) => use.native),
  }));
  context.put('values-index.json', index);
  context.urls.push('/natives/values');
  for (const list of lists) {
    const names = list.values.map((value: Json) => value.name).filter(Boolean);
    context.search.push({ t: list.title, u: valueListUrl(list.id), k: 'value list', s: list.about, x: isInCatalog(list.id) ? '' : names.join(' ') });
    if (isInCatalog(list.id)) continue;
    const full: ValueList = { ...list, members: (list.members ?? []).map((member: string) => memberLink(context, member)), uses: uses.get(list.id) ?? [] };
    context.put(`values/${list.id}.json`, full);
    context.urls.push(valueListUrl(list.id));
  }
}
