// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/** A Lua metamethod's operator, by the name the reference gives it (`add` → `+`). */
export const OPERATORS: Record<string, string> = {
  add: '+',
  sub: '-',
  mul: '*',
  div: '/',
  mod: '%',
  pow: '^',
  unm: '-',
  idiv: '//',
  concat: '..',
  len: '#',
  eq: '==',
  lt: '<',
  le: '<=',
};
