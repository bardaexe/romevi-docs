// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** How a script calls a native: the three call forms, and what it gives for each parameter. */

import type { Native } from '@shared/types';

/** What `Native.Out` is given for a pointer parameter, by the pointer's type. */
const OUT: Record<string, string> = {
  'int*': "'int'",
  'Hash*': "'int'",
  'Hash32*': "'int'",
  'BOOL*': "'bool'",
  'float*': "'float'",
  'Vector3*': "'vector3'",
  'Entity*': "'entity'",
  'Ped*': "'entity'",
  'Vehicle*': "'entity'",
  'Object*': "'entity'",
  'Pickup*': "'entity'",
  'InventoryGuid*': "'entity'",
};

const isOut = (type: string) => type.endsWith('*') && type !== 'const char*' && type !== 'char*';

/** One call, its arguments on one line, or one a line when that is long. */
function call(head: string, args: string[]) {
  const flat = `${head}(${args.join(', ')})`;
  return flat.length <= 76 ? flat : `${head}(\n${args.map((a) => `    ${a}`).join(',\n')}\n)`;
}

/** The three ways to call a native: in a game, and from the server sending or waiting. */
export function callForms(n: Native) {
  const args = n.params.map((p) => (isOut(p.type) ? `Native.Out(${OUT[p.type] ?? ''})` : p.name));
  const results = [...(n.returns !== 'void' ? ['result'] : []), ...n.params.filter((p) => isOut(p.type)).map((p) => p.name)];
  const take = results.length ? `local ${results.join(', ')} = ` : '';
  const path = `${n.domain}.${n.name}`;
  return [
    { label: 'In an in-game function', note: 'Runs in that game, in the frame, and returns at once.', code: take + call(`Native.${path}`, args) },
    { label: 'From the server, sending', note: 'Runs in that player’s game; the script goes on and nothing comes back. No thread needed.', code: call(`player.Native.${path}`, args) },
    {
      label: 'From the server, waiting',
      note: results.length ? 'Waits in this thread for the player’s game to answer.' : 'Waits in this thread until the player’s game has run it.',
      code: take + call(`player.Native.Await.${path}`, args),
    },
  ];
}

/** What a script gives for a parameter of this type, or gets back for a result. */
export function giveIt(p: { name: string; type: string }, result = false): string {
  const t = p.type;
  if (isOut(t)) return 'Native.Out: what the native writes comes back after its result.';
  if (t === 'BOOL') return 'A boolean.';
  if (t === 'int' || t === 'float') return 'A number.';
  if (t === 'Hash' || t === 'Hash32') return result ? 'The 32-bit hash.' : 'The 32-bit hash, or the name (hashed as Hash.Of).';
  if (t === 'Hash64') return p.name === 'modelKey' ? 'The model’s 64-bit key, or its name (as Hash.Model).' : 'The 64-bit number.';
  if (t === 'const char*' || t === 'char*') return 'A string.';
  if (t.startsWith('Vector3')) return result ? 'A Vector3.' : 'A Vector3, or three numbers in a row.';
  if (['Entity', 'Ped', 'Vehicle', 'Object', 'Pickup'].includes(t)) return result ? 'A handle of that game: it means something only there.' : 'A handle of that game, or a Player, Ped, Vehicle, Object or Pickup.';
  if (t.startsWith('Any')) return result ? 'A number.' : 'A number, a boolean or a handle.';
  return result ? 'The handle.' : 'What an earlier native returned.';
}
