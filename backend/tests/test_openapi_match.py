import unittest

from services.repo_scanner import find_terms
from tests.test_repo_scanner import make_zip


class OpenAPIMatchTests(unittest.TestCase):
    def test_openapi_path_matches_code(self):
        term = "root['paths']['/v1/charges']['post']"
        hits = find_terms(make_zip({"r/a.py": "'/v1/charges'"}), {term})
        self.assertEqual(hits, {term: [("a.py", 1)]})
