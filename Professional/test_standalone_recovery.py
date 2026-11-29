import unittest
import pathlib
import threading
import urllib.request
import urllib.error
from standalone_recovery import load_files, RecoveryHandler
from http.server import ThreadingHTTPServer

class StandaloneRecoveryTests(unittest.TestCase):
    def test_runtime_is_complete_and_contains_no_hosted_or_secret_endpoint(self):
        files = load_files()
        self.assertIn('/beneficiary-browser.mjs', files)
        self.assertNotIn('/.git/config', files)
        self.assertNotIn('/test-support/frozen-source.json', files)
        self.assertNotIn('/creator-wallet-setup.mjs', files)

    def test_loopback_static_server_rejects_private_paths_posts_and_foreign_origins(self):
        with ThreadingHTTPServer(('127.0.0.1', 0), RecoveryHandler) as server:
            server.recovery_files = load_files()
            thread = threading.Thread(target=server.serve_forever, daemon=True); thread.start()
            base = 'http://127.0.0.1:' + str(server.server_port)
            try:
                with urllib.request.urlopen(base + '/') as response:
                    self.assertEqual(response.status, 200)
                    self.assertEqual(response.headers['X-Content-Type-Options'], 'nosniff')
                with urllib.request.urlopen(base + '/bitcoin-service-evidence.mjs') as response:
                    self.assertEqual(response.headers['Content-Type'], 'application/javascript')
                for suffix in ['/.git/config', '/../../.git/config', '/creator-wallet-setup.mjs', '/?seed=not-a-secret']:
                    with self.assertRaises(urllib.error.HTTPError): urllib.request.urlopen(base + suffix)
                for request in [urllib.request.Request(base+'/', data=b'public-test'), urllib.request.Request(base+'/', headers={'Origin':'https://unrelated.invalid'})]:
                    with self.assertRaises(urllib.error.HTTPError): urllib.request.urlopen(request)
            finally:
                server.shutdown(); thread.join()
