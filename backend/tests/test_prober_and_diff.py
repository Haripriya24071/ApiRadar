import sys
import unittest
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from services.endpoint_prober import (  # noqa: E402
    decode_api_key,
    diff_schemas,
    encode_api_key,
    extract_json_schema,
    mask_api_key,
)
from diff.openapi_differ import _humanize_diff, classify_diff  # noqa: E402
from services.mailer import build_monthly_checkin_html  # noqa: E402


class TestProberAndDiffer(unittest.TestCase):
    def test_api_key_roundtrip_and_masking(self):
        raw = "sk-live-abcdef123456"
        encoded = encode_api_key(raw)
        self.assertIsNotNone(encoded)
        self.assertNotEqual(encoded, raw)
        self.assertEqual(decode_api_key(encoded), raw)
        self.assertEqual(mask_api_key(raw), "sk-l••••3456")

    def test_json_schema_extraction_and_breaking_diff(self):
        prev = extract_json_schema({"id": "123", "amount": 500, "meta": {"ok": True}})
        curr = extract_json_schema({"id": 123, "meta": {"ok": True}})
        breaking, non_breaking = diff_schemas(prev, curr)
        self.assertEqual(non_breaking, [])
        self.assertTrue(any("Removed field 'amount'" in item for item in breaking))
        self.assertTrue(any("Type changed for 'id'" in item for item in breaking))

    def test_openapi_differ_humanize_and_classify(self):
        sev = classify_diff("dictionary_item_removed", "root['paths']['/v1/charges']")
        self.assertEqual(sev, "CRITICAL")
        title, summary = _humanize_diff("Stripe", "dictionary_item_removed", "root['paths']['/v1/charges']", sev)
        self.assertIn("Stripe", title)
        self.assertIn("/v1/charges", title)
        self.assertNotIn("dictionary_item_removed", title)
        self.assertIn("Removed", summary)

    def test_monthly_checkin_html_contains_providers_and_endpoints(self):
        html = build_monthly_checkin_html(
            ["Stripe", "OpenAI"],
            [{"name": "Payments Health", "status": "healthy", "summary": "HTTP 200"}],
        )
        self.assertIn("Stripe, OpenAI", html)
        self.assertIn("Payments Health", html)
        self.assertIn("MONTHLY API CHECK-IN", html)


if __name__ == "__main__":
    unittest.main()
