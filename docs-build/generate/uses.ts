// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** Who uses each table and who gives each reason, gathered while the members are made: shown on the tables' and reasons' pages. */
import { typeWords } from './types-html.ts';

export class Uses {
  /** Table name → the ids of the members and tables whose types name it. */
  readonly shapes = new Map<string, Set<string>>();
  /** Reason → the ids of the members that give it, in the order they were made. */
  readonly reasons = new Map<string, string[]>();

  constructor(private readonly shapeNames: Set<string>) {}

  /** Notes the tables `types` name as used by `id`. */
  noteTypes(id: string, types: (string | null | undefined)[]) {
    for (const t of types) {
      for (const w of typeWords(t)) {
        if (!this.shapeNames.has(w)) continue;
        if (!this.shapes.has(w)) this.shapes.set(w, new Set());
        this.shapes.get(w)!.add(id);
      }
    }
  }

  /** Notes that `id` gives each of `reasons`. */
  noteReasons(id: string, reasons: string[]) {
    for (const r of reasons) {
      if (!this.reasons.has(r)) this.reasons.set(r, []);
      this.reasons.get(r)!.push(id);
    }
  }
}
