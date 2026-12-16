// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

/*
 * The game's two name hashes, of the lowercase name:
 * - the 64-bit model key model natives take (MurmurHash3_x64_128, seed 0, the first half);
 * - the 32-bit JOAAT name hash (Hash.Of in a script), which weapon natives take.
 * Objects are published as names only; their keys are worked out here.
 */

/*
 * MurmurHash3_x64_128's constants and its rotation and shift amounts are the reference
 * implementation's (Austin Appleby's smhasher, MurmurHash3.cpp), with its names h1, h2, k1, k2,
 * c1, c2 and fmix, so the code can be read against it. JOAAT's shifts are Bob Jenkins's
 * one-at-a-time hash as published.
 */

/** Keeps a BigInt to 64 bits. */
const MASK_64 = (1n << 64n) - 1n;
/** MurmurHash3_x64_128's first block multiplier (c1). */
const C1 = 0x87c37b91114253d5n;
/** MurmurHash3_x64_128's second block multiplier (c2). */
const C2 = 0x4cf5ad432745937fn;
/** fmix64's first multiplier. */
const FMIX_MULTIPLIER_1 = 0xff51afd7ed558ccdn;
/** fmix64's second multiplier. */
const FMIX_MULTIPLIER_2 = 0xc4ceb9fe1a85ec53n;
/** Added to h1 after each block. */
const H1_BLOCK_ADD = 0x52dce729n;
/** Added to h2 after each block. */
const H2_BLOCK_ADD = 0x38495ab5n;
/** Bytes in one MurmurHash3_x64_128 block: two 64-bit halves. */
const BLOCK_BYTES = 16;
/** Bytes in one half of a block. */
const HALF_BLOCK_BYTES = 8;
/** Hex digits of the 64-bit model key. */
const MODEL_KEY_DIGITS = 16;
/** Hex digits of the 32-bit JOAAT hash. */
const JOAAT_DIGITS = 8;

const rotl = (value: bigint, bits: bigint) => ((value << bits) | (value >> (64n - bits))) & MASK_64;

function fmix(k: bigint) {
  k ^= k >> 33n;
  k = (k * FMIX_MULTIPLIER_1) & MASK_64;
  k ^= k >> 33n;
  k = (k * FMIX_MULTIPLIER_2) & MASK_64;
  return k ^ (k >> 33n);
}

function bytes(name: string) {
  const lower = name.toLowerCase();
  const result = new Uint8Array(lower.length);
  for (let i = 0; i < lower.length; i++) result[i] = lower.charCodeAt(i) & 0xff;
  return result;
}

function word(data: Uint8Array, at: number, length: number) {
  let value = 0n;
  for (let i = length - 1; i >= 0; i--) value = (value << 8n) | BigInt(data[at + i]!);
  return value;
}

/** The 64-bit model key, as `0x` and 16 upper-case hex digits. */
export function modelKey(name: string): string {
  const data = bytes(name);
  let h1 = 0n;
  let h2 = 0n;
  const blocks = Math.floor(data.length / BLOCK_BYTES);
  for (let i = 0; i < blocks; i++) {
    const k1 = word(data, i * BLOCK_BYTES, HALF_BLOCK_BYTES);
    const k2 = word(data, i * BLOCK_BYTES + HALF_BLOCK_BYTES, HALF_BLOCK_BYTES);
    h1 ^= (rotl((k1 * C1) & MASK_64, 31n) * C2) & MASK_64;
    h1 = ((rotl(h1, 27n) + h2) * 5n + H1_BLOCK_ADD) & MASK_64;
    h2 ^= (rotl((k2 * C2) & MASK_64, 33n) * C1) & MASK_64;
    h2 = ((rotl(h2, 31n) + h1) * 5n + H2_BLOCK_ADD) & MASK_64;
  }
  const tail = data.length - blocks * BLOCK_BYTES;
  if (tail > HALF_BLOCK_BYTES) h2 ^= (rotl((word(data, blocks * BLOCK_BYTES + HALF_BLOCK_BYTES, tail - HALF_BLOCK_BYTES) * C2) & MASK_64, 33n) * C1) & MASK_64;
  if (tail > 0) h1 ^= (rotl((word(data, blocks * BLOCK_BYTES, Math.min(tail, HALF_BLOCK_BYTES)) * C1) & MASK_64, 31n) * C2) & MASK_64;
  const length = BigInt(data.length);
  h1 ^= length;
  h2 ^= length;
  h1 = (h1 + h2) & MASK_64;
  h2 = (h2 + h1) & MASK_64;
  h1 = fmix(h1);
  h2 = fmix(h2);
  return `0x${((h1 + h2) & MASK_64).toString(16).toUpperCase().padStart(MODEL_KEY_DIGITS, '0')}`;
}

/** The 32-bit JOAAT name hash, as `0x` and 8 upper-case hex digits. */
export function joaat(name: string): string {
  let hash = 0;
  for (const byte of bytes(name)) {
    hash = (hash + byte) >>> 0;
    hash = (hash + (hash << 10)) >>> 0;
    hash = (hash ^ (hash >>> 6)) >>> 0;
  }
  hash = (hash + (hash << 3)) >>> 0;
  hash = (hash ^ (hash >>> 11)) >>> 0;
  hash = (hash + (hash << 15)) >>> 0;
  return `0x${hash.toString(16).toUpperCase().padStart(JOAAT_DIGITS, '0')}`;
}
