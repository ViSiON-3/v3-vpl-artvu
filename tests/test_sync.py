import json
from pathlib import Path
import tempfile
import unittest
import zipfile

from companion.sync import exclusive, stage


class TestSync(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.year = self.root / "2026"
        self.pack = self.year / "testpack"
        self.pack.mkdir(parents=True)
        self.inbox = self.root / "inbox"
        self.inbox.mkdir()
        self.manifest = self.pack / ".fetch16c.json"
        self.record = dict(name="testpack", year=2026, complete=True, version=2)
        self.manifest.write_text(json.dumps(self.record))
        (self.pack / "demo.ANS").write_bytes(b"\xdb")

    def test_supported_members_only(self):
        (self.pack / "extra.exe").write_bytes(b"extra")
        (self.pack / "large.txt").write_bytes(b"x" * 4194305)
        (self.pack / "nested").mkdir()
        (self.pack / "nested/info.diz").write_text("info")
        stage(self.year, self.inbox, set(), set())
        with zipfile.ZipFile(self.inbox / "testpack.zip") as z:
            self.assertEqual(z.namelist(), ["demo.ANS", "nested/info.diz"])
            self.assertEqual(z.read("demo.ANS"), b"\xdb")

    def test_skip_existing_and_unselected(self):
        stage(self.year, self.inbox, {"testpack.zip"}, set())
        stage(self.year, self.inbox, set(), {"other"})
        self.assertFalse(list(self.inbox.iterdir()))

    def test_incomplete_or_wrong_pack(self):
        for bad in [dict(complete=False), dict(year=2025), dict(name="other"),
                    dict(damaged_files=["demo.ANS"])]:
            self.manifest.write_text(json.dumps(dict(self.record, **bad)))
            stage(self.year, self.inbox, set(), set())
            self.assertFalse(list(self.inbox.iterdir()))

    def test_exclusion(self):
        lock = self.root / "lock"
        with exclusive(lock):
            with self.assertRaises(OSError):
                with exclusive(lock):
                    self.fail("Concurrent sync allowed")
        with exclusive(lock):
            pass
