# Copyright (c) 2026 ROME VI and the ROME VI contributors.
# SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

"""Tests for catalog-animations.py.

    python -I -m unittest discover -s scripts -p "test_*.py"
"""

import gzip
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent


def load(name):
    spec = importlib.util.spec_from_file_location(name.replace("-", "_"), HERE / f"{name}.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


animations = load("catalog-animations")

HEADER = "archive\tarchive_start\trow\ttype\tkey\tjoaat\tname\tevidence\tsource"


def index_row(name, kind="zcd", evidence="both-hashes-match", name_hash=None):
    name_hash = animations.joaat(name) if name_hash is None else name_hash
    return f"anim.rpf\t0\t0\t{kind}\t0\t{name_hash:08x}\t{name}\t{evidence}\tembedded-label"


class Dictionaries(unittest.TestCase):
    def read(self, rows):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder, "entries.tsv.gz")
            with gzip.open(path, "wt", encoding="utf-8") as out:
                out.write("\n".join([HEADER, *rows]) + "\n")
            return animations.read_dictionaries(path)

    def test_only_proven_clip_dictionaries_are_kept(self):
        names = self.read(
            [
                index_row("a@proven"),
                index_row("a@texture", kind="ytd"),
                index_row("a@guessed", evidence="joaat-only"),
                index_row("a@wrong_hash", name_hash=0x12345678),
            ]
        )
        self.assertEqual(names, {"a@proven"})


class Clips(unittest.TestCase):
    def read(self, lines, names):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder, "labels.jsonl")
            path.write_text("".join(json.dumps(line) + "\n" for line in lines), encoding="utf-8")
            return animations.read_clips(path, names)

    def test_a_dictionary_s_clips_are_its_clip_labels_without_tracks(self):
        clips = self.read(
            [[1, 0, ["x@y", "x@y-0", "wave.clip", "base.clip", "wave.anim", "l@nku8"]], [2, -1, ["prop_a"]]],
            {"x@y"},
        )
        self.assertEqual(clips, {"x@y": (["base", "wave"], False)})

    def test_a_list_cut_by_the_index_is_marked(self):
        labels = ["big@one"] + [f"c{i}.clip" for i in range(animations.INDEX_LABEL_CAP - 1)]
        clips = self.read([[1, 0, labels]], {"big@one"})
        self.assertTrue(clips["big@one"][1])


class Lines(unittest.TestCase):
    def test_each_line_is_a_name_its_clips_and_its_marks(self):
        names = {"b@two", "a@one", "c@none"}
        clips = {"a@one": (["base", "idle"], False), "b@two": (["x"], True)}
        lines, counts = animations.build(names, clips, {animations.joaat("a@one")})
        self.assertEqual(lines, ["a@one\tbase idle\t*", "b@two\tx\t+", "c@none"])
        self.assertEqual(counts, {"animations": 3, "animations_clips": 3, "animations_in_scripts": 1, "animations_without_clips": 1})

    def test_merge_adds_the_kind_and_keeps_the_rest(self):
        catalog = {"vehicles": [], "sources": {"vehicles": "v"}, "counts": {"vehicles": 0}}
        meta = {"sources": {"animations": "a"}, "counts": {"animations": 3}}
        merged = animations.merge(meta, catalog)
        self.assertEqual(merged["sources"], {"vehicles": "v", "animations": "a"})
        self.assertEqual(merged["counts"], {"vehicles": 0, "animations": 3})
        self.assertNotIn("animations", catalog["sources"])


if __name__ == "__main__":
    unittest.main()
