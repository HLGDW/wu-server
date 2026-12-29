"""Offline regression tests for safe updates of the two published leaderboards."""
from contextlib import redirect_stderr, redirect_stdout
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("ranking", ROOT / "scripts" / "update-llm-ranking.py")
ranking = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(ranking)


class RankingTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.out = Path(folder.name) / "llm-top20.json"
        self.original = (ROOT / "data" / self.out.name).read_bytes()
        self.out.write_bytes(self.original)
        self.data = json.loads(self.original)
        self.arena = self.data["boards"]["arena"]["models"]
        providers = {p[0]: key for key, p in ranking.PROVIDERS.items()}
        self.rows = [{"row": {
            "category": "overall", "model_name": m["name"], "rating": m["score"],
            "organization": providers.get(m["provider"], m["provider"]),
            "license": "Proprietary" if m["license"] == "闭源" else m["license"],
        }} for m in self.arena]
        self.enterContext(patch.object(ranking, "OUT", self.out))
        self.request = self.enterContext(patch("urllib.request.urlopen"))

    def run_update(self, rows=None):
        payload = {"rows": self.rows if rows is None else rows}
        self.request.return_value = io.BytesIO(json.dumps(payload).encode("utf-8"))
        with redirect_stderr(io.StringIO()), redirect_stdout(io.StringIO()):
            return ranking.main()

    def test_preserves_manual_board_and_arena_annotations(self):
        # A different prior order exercises rank changes without inventing scores.
        previous = self.arena
        previous[0], previous[1] = previous[1], previous[0]
        for model, item in zip(previous, self.rows):
            model["score"] = item["row"]["rating"]
        previous[0]["rank"], previous[1]["rank"] = 1, 2
        self.out.write_text(json.dumps(self.data, ensure_ascii=False), encoding="utf-8")
        self.assertEqual(self.run_update(), 0)
        result = json.loads(self.out.read_text(encoding="utf-8"))
        self.assertEqual(result["boards"]["aa"], self.data["boards"]["aa"])
        updated = result["boards"]["arena"]["models"]
        self.assertEqual(len(updated), 20)
        by_name = {m["name"]: m for m in previous}
        for rank, (model, item) in enumerate(zip(updated, self.rows), 1):
            old = by_name[item["row"]["model_name"]]
            self.assertEqual(model["rank"], rank)
            self.assertEqual(model["score"], item["row"]["rating"])
            self.assertEqual(model["previousRank"], old["rank"])
            self.assertEqual(model["delta"], old["rank"] - rank)
            for field in ("name", "note", "tags", "contextWindow", "officialUrl"):
                self.assertEqual(model[field], old[field])

    def test_new_entry_does_not_inherit_or_invent_annotations(self):
        prior = {m["name"] for m in self.arena}
        other = next(m for m in self.data["boards"]["aa"]["models"] if m["name"] not in prior)
        self.arena[0]["name"] = other["name"]
        self.out.write_text(json.dumps(self.data, ensure_ascii=False), encoding="utf-8")
        self.assertEqual(self.run_update(), 0)
        new = json.loads(self.out.read_bytes())["boards"]["arena"]["models"][0]
        self.assertEqual(new["name"], self.rows[0]["row"]["model_name"])
        self.assertIsNone(new["previousRank"])
        self.assertIsNone(new["delta"])
        self.assertEqual(new["tags"], [])
        self.assertEqual(new["note"], "—")
        self.assertEqual(new["contextWindow"], "—")

    def test_license_labels_for_filters_preserve_unclassified_values(self):
        for tag, expected in [("Proprietary", "闭源"), ("Apache-2.0", "开源"),
                              ("MIT", "开源"), ("Custom License", "Custom License")]:
            with self.subTest(tag=tag):
                self.rows[0]["row"]["license"] = tag
                self.assertEqual(self.run_update(), 0)
                result = json.loads(self.out.read_bytes())
                self.assertEqual(result["boards"]["arena"]["models"][0]["license"], expected)

    def test_missing_or_damaged_snapshot_is_never_replaced(self):
        broken = [None, b"\xff", b"{", b"{}", b'{"boards":{"arena":{}}}']
        for board in ("arena", "aa"):
            data = json.loads(self.original)
            data["boards"][board]["models"].pop()
            broken.append(json.dumps(data).encode())
        for field, value in (("rank", True), ("score", None), ("tags", None)):
            data = json.loads(self.original)
            data["boards"]["arena"]["models"][0][field] = value
            broken.append(json.dumps(data).encode())
        for content in broken:
            with self.subTest(size=len(content) if content else None):
                if content is None:
                    self.out.unlink()
                else:
                    self.out.write_bytes(content)
                self.assertNotEqual(self.run_update(), 0)
                self.request.assert_not_called()
                if content is None:
                    self.assertFalse(self.out.exists())
                else:
                    self.assertEqual(self.out.read_bytes(), content)

    def test_bad_responses_do_not_change_a_byte(self):
        for field, value in (("rating", True), ("rating", float("nan")),
                             ("rating", float("inf")), ("rating", "0"), ("rating", 0),
                             ("category", ""), ("model_name", " "),
                             ("model_name", self.arena[1]["name"]),
                             ("organization", None), ("license", "")):
            with self.subTest(field=field, value=value):
                first = dict(self.rows[0]["row"])
                first[field] = value
                self.assertNotEqual(self.run_update([{"row": first}] + self.rows[1:]), 0)
                self.assertEqual(self.out.read_bytes(), self.original)
        for rows in (self.rows[:-1], self.rows[::-1], [{}]):
            with self.subTest(count=len(rows)):
                self.assertNotEqual(self.run_update(rows), 0)
                self.assertEqual(self.out.read_bytes(), self.original)

    def test_network_and_replace_failures_keep_snapshot_and_remove_staging_file(self):
        for fail in (patch.object(self.request, "side_effect", TimeoutError()),
                     patch.object(json, "dump", side_effect=OSError()),
                     patch.object(Path, "replace", side_effect=OSError())):
            with fail:
                self.assertNotEqual(self.run_update(), 0)
                self.assertEqual(self.out.read_bytes(), self.original)
                self.assertEqual(list(self.out.parent.iterdir()), [self.out])
