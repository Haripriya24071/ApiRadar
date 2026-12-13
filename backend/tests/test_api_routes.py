import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Isolate test DB and disable background scraping before importing app/config
_TMP_DIR = tempfile.mkdtemp(prefix="apiradar_test_")
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{Path(_TMP_DIR, 'test.db').as_posix()}"
os.environ["INLINE_MONITORING_ENABLED"] = "false"
os.environ["APP_ENV"] = "test"
os.environ["SMTP_USER"] = ""
os.environ["SMTP_PASSWORD"] = ""
os.environ["RESEND_API_KEY"] = ""

import httpx  # noqa: E402
from database import init_db  # noqa: E402
from main import app  # noqa: E402
from seed_catalog import seed as seed_catalog  # noqa: E402


class TestBackendAPI(unittest.IsolatedAsyncioTestCase):
    @classmethod
    def setUpClass(cls):
        import asyncio
        asyncio.run(init_db())
        asyncio.run(seed_catalog(skip_scrape=True))

    async def asyncSetUp(self):
        self.transport = httpx.ASGITransport(app=app)
        self.client = httpx.AsyncClient(transport=self.transport, base_url="http://testserver")

    async def asyncTearDown(self):
        await self.client.aclose()

    async def test_ping_healthcheck(self):
        resp = await self.client.get("/ping")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["status"], "ok")

    async def test_catalog_list_and_custom_api_creation(self):
        list_resp = await self.client.get("/api/apis")
        self.assertEqual(list_resp.status_code, 200)
        apis = list_resp.json()
        self.assertGreaterEqual(len(apis), 10)

        create_resp = await self.client.post(
            "/api/apis",
            json={
                "name": "Acme Payments Test",
                "category": "payments",
                "changelog_url": "https://example.com/changelog",
            },
        )
        self.assertEqual(create_resp.status_code, 201)
        created = create_resp.json()
        self.assertEqual(created["name"], "Acme Payments Test")
        self.assertTrue(created["slug"].startswith("acme-payments-test"))

        detail_resp = await self.client.get(f"/api/apis/{created['slug']}")
        self.assertEqual(detail_resp.status_code, 200)
        self.assertEqual(detail_resp.json()["slug"], created["slug"])

    async def test_auth_register_login_me_and_preferences(self):
        creds = {"email": "ci_tester@example.com", "password": "strongpassword123"}
        reg = await self.client.post("/api/auth/register", json=creds)
        self.assertEqual(reg.status_code, 201)

        login = await self.client.post("/api/auth/login", json=creds)
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.json()["user"]["email"], creds["email"])

        me = await self.client.get("/api/auth/me")
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["email"], creds["email"])

        pref = await self.client.patch(
            "/api/auth/preferences",
            json={"email_digest_enabled": False, "weekly_summary_enabled": True},
        )
        self.assertEqual(pref.status_code, 200)
        self.assertFalse(pref.json()["email_digest_enabled"])
        self.assertTrue(pref.json()["weekly_summary_enabled"])

    async def test_monitored_endpoint_probe_lifecycle(self):
        fake_probe = {
            "status": "healthy",
            "status_code": 200,
            "latency_ms": 42,
            "error": None,
            "deprecation_header": None,
            "sunset_header": None,
            "sunset_days": None,
            "rate_limit_limit": 100,
            "rate_limit_remaining": 95,
            "rate_limit_reset": None,
            "schema_fingerprint": {"ok": "boolean", "version": "string"},
            "diff_summary": "Endpoint healthy — schema and headers unchanged",
            "breaking_changes": [],
            "non_breaking_changes": [],
        }
        headers = {"X-Guest-Id": "test-guest-123"}
        with patch("routers.endpoints.probe_endpoint", new=AsyncMock(return_value=fake_probe)):
            created = await self.client.post(
                "/api/endpoints",
                headers=headers,
                json={
                    "name": "Test Health Endpoint",
                    "url": "https://api.example.com/health",
                    "method": "GET",
                    "api_key": "sk-secret-key-9999",
                },
            )
            self.assertEqual(created.status_code, 201)
            ep = created.json()
            self.assertEqual(ep["status"], "healthy")
            self.assertEqual(ep["api_key_masked"], "sk-s••••9999")
            self.assertNotIn("sk-secret-key-9999", str(ep))

            listed = await self.client.get("/api/endpoints", headers=headers)
            self.assertEqual(listed.status_code, 200)
            self.assertEqual(len(listed.json()), 1)

            deleted = await self.client.delete(f"/api/endpoints/{ep['id']}", headers=headers)
            self.assertEqual(deleted.status_code, 204)

    async def test_forecasts_endpoint_returns_valid_structure(self):
        resp = await self.client.get("/api/forecasts?horizon_days=90")
        self.assertEqual(resp.status_code, 200)
        items = resp.json()
        self.assertIsInstance(items, list)
        self.assertGreater(len(items), 0)
        self.assertIn("status", items[0])
        self.assertIn("api_slug", items[0])


if __name__ == "__main__":
    unittest.main()
