# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Tests of sync-docs.py: the schemas editors fetch (python -I -m unittest discover -s scripts)."""

import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("sync_docs", HERE / "sync-docs.py")
sync_docs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sync_docs)


class CopySchemas(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.server = Path(folder.name) / "server"
        (self.server / "docs" / "api").mkdir(parents=True)
        self.addCleanup(setattr, sync_docs, "SCHEMAS", sync_docs.SCHEMAS)
        sync_docs.SCHEMAS = Path(folder.name) / "site" / "schema"

    def write(self, name, address):
        path = self.server / "docs" / "api" / f"{name}.schema.json"
        path.write_bytes(json.dumps({"$id": address}).encode() + b"\r\n")

    def test_each_goes_where_its_address_says(self):
        names = ["manifest", "mods", "relay", "server"]
        for name in names:
            self.write(name, f"https://docs.romevi.net/schema/{name}.json")
        sync_docs.copy_schemas(self.server)
        self.assertEqual(sorted(path.name for path in sync_docs.SCHEMAS.iterdir()), [f"{name}.json" for name in names])
        self.assertNotIn(b"\r", (sync_docs.SCHEMAS / "server.json").read_bytes())

    def test_a_schema_of_another_address_stops_the_sync(self):
        self.write("server", "https://docs.romevi.net/schemas/server.json")
        with self.assertRaises(SystemExit):
            sync_docs.copy_schemas(self.server)


if __name__ == "__main__":
    unittest.main()
