import io
import unittest
import zipfile

from services.repo_scanner import find_terms, repo_slug


def make_zip(files):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        for name, text in files.items():
            z.writestr(name, text)
    return buf.getvalue()


class RepoScannerTests(unittest.TestCase):
    def test_finds_line_and_skips_vendored(self):
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as z:
            z.writestr("repo-abc/app.py", "x = 1\nurl = '/v1/charges'\n")
            z.writestr("repo-abc/node_modules/a.js", "'/v1/charges'")
        hits = find_terms(buf.getvalue(), {"/v1/charges", "/user"})
        self.assertEqual(hits, {"/v1/charges": [("app.py", 2)]})

    def test_only_github_urls(self):
        self.assertEqual(repo_slug("https://github.com/a/b.git"), "a/b")
        with self.assertRaises(ValueError):
            repo_slug("http://localhost/a/b")
