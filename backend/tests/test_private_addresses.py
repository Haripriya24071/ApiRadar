import asyncio
import unittest

import httpx

from services.endpoint_prober import _block_private


class PrivateAddressTests(unittest.TestCase):
    def test_private_addresses_blocked(self):
        for url in ("http://127.0.0.1/", "http://169.254.169.254/", "http://10.0.0.1/"):
            with self.assertRaises(ValueError):
                asyncio.run(_block_private(httpx.Request("GET", url)))
