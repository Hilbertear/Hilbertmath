"""Exercise local publishing without using a network or touching the author's drafts."""
from pathlib import Path
import base64
import tempfile
import unittest
from unittest.mock import patch

from mkdocs.exceptions import PluginError
from mkdocs.utils.meta import get_data

from hooks.content_catalog import _PostCheck
from tools import studio


class StudioTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.store = Path(folder.name)
        mocked = patch.object(studio, "STORE", self.store)
        mocked.start()
        self.addCleanup(mocked.stop)
        self.essay = dict(kind="essay", title="短文：一则", body="一段 **文字**。\n\n一行公式 $a<b$。",
                          date="2026-01-01", tags="随笔，数学", version="预印本", comments=True)

    def test_draft_is_private_and_keeps_latest_copy(self):
        draft = studio.save(self.essay)
        new = studio.save({**draft, "title": "更新"})
        with self.assertRaises(studio.Problem):
            studio.save(draft)
        self.assertEqual(studio.load(new["id"])["title"], "更新")
        self.assertNotIn("body", studio.listing()[0])
        self.assertIn("<strong>文字</strong>", studio.preview(new))
        with self.assertRaises(studio.Problem):
            studio.load("../other")

    def test_render_article(self):
        for kind in ("essay", "reading", "math"):
            draft = studio.save({**self.essay, "kind": kind, "comments": False})
            files, path = studio.render(draft)
            self.assertTrue(path.startswith(studio.SECTIONS[kind][0] + "/post-"))
            self.assertEqual(list(files), ["docs/" + path[:-1] + ".md"])
            text, meta = get_data(next(iter(files.values())).decode("utf-8"))
            self.assertEqual(meta["tags"], ["随笔", "数学"])
            self.assertEqual(meta["title"], draft["title"])
            self.assertFalse(meta["comments"])
            self.assertTrue(meta["comment_id"].startswith("post-"))
            self.assertIn(draft["body"], text)

    def test_paper_with_and_without_attachment(self):
        pdf = b"%PDF-1.4\n%%EOF\n"
        data = {**self.essay, "kind": "paper", "body": "", "pdfName": "private-name.pdf",
                "pdfBase64": base64.b64encode(pdf).decode()}
        draft = studio.save(data)
        saved = studio.save({**draft, "title": "改过的论文标题"})
        files, path = studio.render(studio.load(saved["id"]))
        self.assertEqual(path.split("/")[0], "papers")
        self.assertIn(pdf, files.values())
        self.assertNotIn("private-name", str(files))
        self.assertNotIn("_pdf", saved)
        with self.assertRaises(studio.Problem):
            studio.save({**data, "pdfBase64": "AAAA"})
        changed = studio.save({**saved, "pdfName": "", "link": "https://example.org/paper"})
        self.assertEqual(len(studio.render(changed)[0]), 1)
        with self.assertRaises(studio.Problem):
            studio.render({**changed, "link": "http://example.org"})
        with self.assertRaises(studio.Problem):
            studio.render({**changed, "link": ""})

    def test_imported_html(self):
        for text in ('<script>void 0</script>', '<img onerror="x">', '<a href="javascript:void(0)">X</a>'):
            with self.assertRaises(PluginError):
                _PostCheck().feed(text)
        _PostCheck().feed('<p>plain <strong>text</strong></p><a href="https://example.org/">link</a>')
