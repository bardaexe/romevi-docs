# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""The game's name hashes: the one Python copy, for sync-docs.py and the catalog scripts.

The site has the same in shared/hashes.ts and the portal in its Rust; shared/hash-vectors.json
holds names and their hashes that all of them are tested against (test_romevi_hashes.py and
shared/hashes.test.ts here).
"""

# MurmurHash3_x64_128's constants and its rotation and shift amounts are the reference
# implementation's (Austin Appleby's smhasher, MurmurHash3.cpp), with its names h1, h2, k1, k2,
# c1, c2 and fmix, so the code can be read against it. JOAAT's shifts are Bob Jenkins's
# one-at-a-time hash as published.

MASK_32 = 0xFFFFFFFF
"""Keeps an int to 32 bits."""
MASK_64 = (1 << 64) - 1
"""Keeps an int to 64 bits."""
C1 = 0x87C37B91114253D5
"""MurmurHash3_x64_128's first block multiplier (c1)."""
C2 = 0x4CF5AD432745937F
"""MurmurHash3_x64_128's second block multiplier (c2)."""
FMIX_MULTIPLIER_1 = 0xFF51AFD7ED558CCD
"""fmix64's first multiplier."""
FMIX_MULTIPLIER_2 = 0xC4CEB9FE1A85EC53
"""fmix64's second multiplier."""
H1_BLOCK_ADD = 0x52DCE729
"""Added to h1 after each block."""
H2_BLOCK_ADD = 0x38495AB5
"""Added to h2 after each block."""
BLOCK_BYTES = 16
"""Bytes in one MurmurHash3_x64_128 block: two 64-bit halves."""
HALF_BLOCK_BYTES = 8
"""Bytes in one half of a block."""


def joaat(text):
    """The 32-bit JOAAT of the lowercase text (Hash.Of in a script)."""
    value = 0
    for byte in text.lower().encode("ascii"):
        value = (value + byte) & MASK_32
        value = (value + (value << 10)) & MASK_32
        value ^= value >> 6
    value = (value + (value << 3)) & MASK_32
    value ^= value >> 11
    return (value + (value << 15)) & MASK_32


def _rotl(value, bits):
    return ((value << bits) | (value >> (64 - bits))) & MASK_64


def _fmix(k):
    k ^= k >> 33
    k = (k * FMIX_MULTIPLIER_1) & MASK_64
    k ^= k >> 33
    k = (k * FMIX_MULTIPLIER_2) & MASK_64
    return k ^ (k >> 33)


def model_key(name):
    """The 64-bit model key model natives take (a texture's key too): MurmurHash3_x64_128 of the
    lowercase name, seed 0, its first 64-bit half."""
    data = name.lower().encode("ascii")
    h1 = h2 = 0
    blocks = len(data) // BLOCK_BYTES
    for i in range(blocks):
        start = i * BLOCK_BYTES
        k1 = int.from_bytes(data[start : start + HALF_BLOCK_BYTES], "little")
        k2 = int.from_bytes(data[start + HALF_BLOCK_BYTES : start + BLOCK_BYTES], "little")
        h1 ^= (_rotl((k1 * C1) & MASK_64, 31) * C2) & MASK_64
        h1 = ((_rotl(h1, 27) + h2) * 5 + H1_BLOCK_ADD) & MASK_64
        h2 ^= (_rotl((k2 * C2) & MASK_64, 33) * C1) & MASK_64
        h2 = ((_rotl(h2, 31) + h1) * 5 + H2_BLOCK_ADD) & MASK_64
    tail = data[blocks * BLOCK_BYTES :]
    if len(tail) > HALF_BLOCK_BYTES:
        h2 ^= (_rotl((int.from_bytes(tail[HALF_BLOCK_BYTES:], "little") * C2) & MASK_64, 33) * C1) & MASK_64
    if tail:
        h1 ^= (_rotl((int.from_bytes(tail[:HALF_BLOCK_BYTES], "little") * C1) & MASK_64, 31) * C2) & MASK_64
    h1 ^= len(data)
    h2 ^= len(data)
    h1 = (h1 + h2) & MASK_64
    h2 = (h2 + h1) & MASK_64
    h1, h2 = _fmix(h1), _fmix(h2)
    return (h1 + h2) & MASK_64


def hex32(value):
    """A 32-bit hash as the catalog writes it: 0x and eight upper-case digits."""
    return f"0x{value:08X}"
