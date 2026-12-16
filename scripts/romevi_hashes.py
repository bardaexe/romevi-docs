# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""The game's name hashes: the one Python copy, for sync-docs.py and the catalog scripts.

The site has the same in shared/hashes.ts and the portal in its Rust; shared/hash-vectors.json
holds names and their hashes that all of them are tested against (test_romevi_hashes.py and
shared/hashes.test.ts here).
"""

M32 = 0xFFFFFFFF
M64 = (1 << 64) - 1


def joaat(text):
    """The 32-bit JOAAT of the lowercase text (Hash.Of in a script)."""
    value = 0
    for byte in text.lower().encode("ascii"):
        value = (value + byte) & M32
        value = (value + (value << 10)) & M32
        value ^= value >> 6
    value = (value + (value << 3)) & M32
    value ^= value >> 11
    return (value + (value << 15)) & M32


def _rotl(x, r):
    return ((x << r) | (x >> (64 - r))) & M64


def _fmix(k):
    k ^= k >> 33
    k = (k * 0xFF51AFD7ED558CCD) & M64
    k ^= k >> 33
    k = (k * 0xC4CEB9FE1A85EC53) & M64
    return k ^ (k >> 33)


def model_key(name):
    """The 64-bit model key model natives take (a texture's key too): MurmurHash3_x64_128 of the
    lowercase name, seed 0, its first 64-bit half."""
    data = name.lower().encode("ascii")
    c1, c2 = 0x87C37B91114253D5, 0x4CF5AD432745937F
    h1 = h2 = 0
    blocks = len(data) // 16
    for i in range(blocks):
        k1 = int.from_bytes(data[i * 16 : i * 16 + 8], "little")
        k2 = int.from_bytes(data[i * 16 + 8 : i * 16 + 16], "little")
        h1 ^= (_rotl((k1 * c1) & M64, 31) * c2) & M64
        h1 = ((_rotl(h1, 27) + h2) * 5 + 0x52DCE729) & M64
        h2 ^= (_rotl((k2 * c2) & M64, 33) * c1) & M64
        h2 = ((_rotl(h2, 31) + h1) * 5 + 0x38495AB5) & M64
    tail = data[blocks * 16 :]
    if len(tail) > 8:
        h2 ^= (_rotl((int.from_bytes(tail[8:], "little") * c2) & M64, 33) * c1) & M64
    if tail:
        h1 ^= (_rotl((int.from_bytes(tail[:8], "little") * c1) & M64, 31) * c2) & M64
    h1 ^= len(data)
    h2 ^= len(data)
    h1 = (h1 + h2) & M64
    h2 = (h2 + h1) & M64
    h1, h2 = _fmix(h1), _fmix(h2)
    return (h1 + h2) & M64


def hex32(value):
    """A 32-bit hash as the catalog writes it: 0x and eight upper-case digits."""
    return f"0x{value:08X}"
