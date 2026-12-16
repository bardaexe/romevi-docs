// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** How a script calls a native: the three call forms, and what it gives for each parameter. */

import type { Native } from '@shared/types';

/** What `Native.Out` is given for a pointer parameter, by the pointer's type. */
const OUT_ARGUMENT_TYPE: Record<string, string> = {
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

/** The longest call kept on one line; a longer one gets an argument a line. */
const ONE_LINE_CALL_LENGTH = 76;

/** One call, its arguments on one line, or one a line when that is long. */
function call(head: string, args: string[]) {
  const flat = `${head}(${args.join(', ')})`;
  return flat.length <= ONE_LINE_CALL_LENGTH ? flat : `${head}(\n${args.map((argument) => `    ${argument}`).join(',\n')}\n)`;
}

/** The three ways to call a native: in a game, and from the server sending or waiting. */
export function callForms(native: Native) {
  const args = native.params.map((parameter) => (isOut(parameter.type) ? `Native.Out(${OUT_ARGUMENT_TYPE[parameter.type] ?? ''})` : parameter.name));
  const results = [...(native.returns !== 'void' ? ['result'] : []), ...native.params.filter((parameter) => isOut(parameter.type)).map((parameter) => parameter.name)];
  const take = results.length ? `local ${results.join(', ')} = ` : '';
  const path = `${native.domain}.${native.name}`;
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
export function giveIt(parameter: { name: string; type: string }, result = false): string {
  const type = parameter.type;
  if (isOut(type)) return 'Native.Out: what the native writes comes back after its result.';
  if (type === 'BOOL') return 'A boolean.';
  if (type === 'int' || type === 'float') return 'A number.';
  if (type === 'Hash' || type === 'Hash32') return result ? 'The 32-bit hash.' : 'The 32-bit hash, or the name (hashed as Hash.Of).';
  if (type === 'Hash64') return parameter.name === 'modelKey' ? 'The model’s 64-bit key, or its name (as Hash.Model).' : 'The 64-bit number.';
  if (type === 'const char*' || type === 'char*') return 'A string.';
  if (type.startsWith('Vector3')) return result ? 'A Vector3.' : 'A Vector3, or three numbers in a row.';
  if (['Entity', 'Ped', 'Vehicle', 'Object', 'Pickup'].includes(type)) return result ? 'A handle of that game: it means something only there.' : 'A handle of that game, or a Player, Ped, Vehicle, Object or Pickup.';
  if (type.startsWith('Any')) return result ? 'A number.' : 'A number, a boolean or a handle.';
  return result ? 'The handle.' : 'What an earlier native returned.';
}
