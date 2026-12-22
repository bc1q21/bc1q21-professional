"""Checks the hosted policy and embedded page policies without network or server writes."""
import base64
import hashlib
import importlib.util
import re
import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
path=ROOT/'infrastructure/nginx/professional-csp.py'
spec=importlib.util.spec_from_file_location('hosted_csp',path)
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
class HeaderTests(unittest.TestCase):
    def test_all_source_pages_and_aliases_have_policies(self):
        routes=module.policies()
        self.assertEqual(len(routes),10)
        self.assertEqual(routes['/'],routes['/index.html'])
        self.assertEqual(routes['/retail-mirror/'],routes['/retail-mirror/index.html'])
        self.assertEqual((path.parent/'professional-csp-map.conf').read_text(),module.render())
    def test_hosted_blocks_local_connections_but_preserves_supported_https(self):
        for uri,policy in module.policies().items():
            self.assertNotIn('localhost',policy);self.assertNotIn('127.0.0.1',policy)
            self.assertIn("frame-ancestors 'self'",policy)
            script=re.search(r'script-src ([^;]+)',policy)[1]
            self.assertNotIn("'unsafe-inline'",script)
            self.assertNotIn("'unsafe-eval'",script)
            if uri in ('/funding-workspace.html','/recipient-gift-specific-prototype.html'):
                self.assertIn('https://blockstream.info/api/',policy)
                self.assertIn('https://mempool.space/api/',policy)
                self.assertIn('https://api.coinbase.com/v2/exchange-rates',policy)
                self.assertIn('http://localhost:*',(ROOT/('Professional'+uri)).read_text())
        self.assertIn("frame-src 'self'",module.policies()['/creator.html'])
        self.assertIn("worker-src 'self'",module.policies()['/recipient-gift-specific-prototype.html'])
    def test_identity_inline_scripts_pinned_exactly(self):
        html=(ROOT/'Professional/index.html').read_text()
        scripts=re.findall(r'<script\b(?![^>]*\bsrc=)[^>]*>(.*?)</script>',html,re.S|re.I)
        self.assertEqual(len(scripts),3)
        for script in scripts:
            token='sha256-'+base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
            self.assertIn(token,module.policies()['/index.html']);self.assertIn(token,html)
