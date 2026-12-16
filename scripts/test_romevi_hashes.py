# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Tests for romevi_hashes.py: the same names and hashes as shared/hashes.ts and the portal.

    python -I -m unittest discover -s scripts -p "test_*.py"
"""

import json
import re
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from romevi_hashes import hex32, joaat, model_key  # noqa: E402

VECTORS = json.loads((HERE.parent / "shared" / "hash-vectors.json").read_text(encoding="utf-8"))["vectors"]


class Vectors(unittest.TestCase):
    def test_every_name_hashes_as_the_vectors_say(self):
        for vector in VECTORS:
            with self.subTest(name=vector["name"]):
                self.assertEqual(hex32(joaat(vector["name"])), vector["joaat"])
                self.assertEqual(f"0x{model_key(vector['name']):016X}", vector["model_key"])


class OneCopy(unittest.TestCase):
    def test_no_script_has_its_own_hash(self):
        for path in sorted(HERE.glob("*.py")):
            if path.name == "romevi_hashes.py":
                continue
            with self.subTest(script=path.name):
                text = path.read_text(encoding="utf-8")
                self.assertIsNone(re.search(r"^def (joaat|model_key|texture_key|_fmix)\(", text, re.M))


if __name__ == "__main__":
    unittest.main()
