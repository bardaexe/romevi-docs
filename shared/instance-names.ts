// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** The name a class's object goes by in its members' signatures (`player:GetHealth()`), where it is not the class's name in lower camel case. */
const INSTANCE: Record<string, string> = {
  InGameFunction: 'fn',
  RelationshipGroup: 'group',
  TaskGroup: 'group',
  Vector2: 'vector',
  Vector3: 'vector',
  Vector4: 'vector',
};

/** `Player` → `player`, `InGameFunction` → `fn`. */
export const instanceOf = (className: string) => INSTANCE[className] ?? className[0]!.toLowerCase() + className.slice(1);
