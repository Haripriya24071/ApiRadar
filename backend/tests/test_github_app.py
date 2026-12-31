import unittest

from fastapi.testclient import TestClient

from config import settings
from main import app


class GitHubAppTests(unittest.TestCase):
    def test_webhook_needs_signature(self):
        settings.GITHUB_WEBHOOK_SECRET = "s"
        r = TestClient(app).post("/api/github/webhook", content=b"{}")
        self.assertEqual(r.status_code, 401)
