import unittest
import pathlib
import threading
import urllib.request
import urllib.error
import re
import posixpath
import tempfile
from unittest.mock import patch
from html.parser import HTMLParser
import standalone_recovery as launcher
from standalone_recovery import load_files, RecoveryHandler
from http.server import ThreadingHTTPServer

class StandaloneRecoveryTests(unittest.TestCase):
    def test_runtime_is_complete_and_contains_no_hosted_or_secret_endpoint(self):
        files = load_files()
        self.assertIn('/beneficiary-browser.mjs', files)
        self.assertNotIn('/.git/config', files)
        self.assertNotIn('/test-support/frozen-source.json', files)
        self.assertNotIn('/' + launcher.INTEGRITY_FILE, files)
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


class ActiveResources(HTMLParser):
    def __init__(self):
        super().__init__(); self.refs = []; self.inert = 0
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'template': self.inert += 1
        if self.inert: return
        if tag in ('img', 'iframe') or (tag == 'script' and a.get('type', '') in ('', 'module', 'text/javascript', 'application/javascript')):
            if a.get('src'): self.refs.append(a['src'])
        if tag == 'link' and a.get('rel') == 'stylesheet': self.refs.append(a['href'])
    def handle_endtag(self, tag):
        if tag == 'template': self.inert -= 1

class StandaloneIntegrationTests(unittest.TestCase):
    def test_active_resource_and_transitive_native_module_closure_is_explicit_and_complete(self):
        files = load_files(); pending = ['/recipient-gift-specific-prototype.html', '/browser-integration/beneficiary-discovery.worker.js']; seen = set()
        while pending:
            path = pending.pop()
            if path in seen: continue
            seen.add(path); self.assertIn(path, files, path)
            refs = []
            if path.endswith('.html'):
                parser = ActiveResources(); parser.feed(files[path].decode()); refs = parser.refs
            elif path.endswith('.mjs'):
                refs = re.findall(r"(?:from\s*|import\s*\()['\"](\.[^'\"]+)['\"]", files[path].decode())
            elif path.endswith('.css'):
                refs = re.findall(r"url\(['\"]?(\.[^)'\"]+)", files[path].decode())
            for ref in refs:
                target = posixpath.normpath(posixpath.join(posixpath.dirname(path), ref))
                self.assertTrue(target.startswith('/')); self.assertIn(target, files, path + ' requires ' + target); pending.append(target)
        self.assertEqual(set(files), seen)
        self.assertEqual(len(files), 16)
        self.assertNotIn('/browser-integration/professional-verification-diagnostic.html', files)

    def test_every_resource_is_approved_and_pinned_without_broad_directory_serving(self):
        import json
        root = pathlib.Path(launcher.__file__).resolve().parents[1]
        policy = json.loads((root / 'infrastructure/deployment/professional-static-allowlist.json').read_text())
        approved = {e['path'].removeprefix('Professional/') for e in policy['entries'] if e['path'].startswith('Professional/')}
        self.assertEqual(len(launcher.FILES), len(set(launcher.FILES)))
        self.assertTrue(set(launcher.FILES) <= approved)
        self.assertNotIn('Professional/standalone_recovery.py', {e['path'] for e in policy['entries']})

    def test_startup_rejects_tampered_new_resource(self):
        with tempfile.TemporaryDirectory() as d:
            root = pathlib.Path(d)
            for name in [*launcher.FILES, launcher.INTEGRITY_FILE]:
                path = root / name; path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes((launcher.ROOT / name).read_bytes())
            (root / 'customer-controls.css').write_text('tampered')
            with self.assertRaisesRegex(ValueError, 'integrity mismatch'): load_files(root)

    def test_startup_rejects_symlink_for_new_resource(self):
        with tempfile.TemporaryDirectory() as d:
            root = pathlib.Path(d)
            for name in [*launcher.FILES, launcher.INTEGRITY_FILE]:
                path = root / name; path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes((launcher.ROOT / name).read_bytes())
            path = root / 'customer-controls.css'; path.unlink(); path.symlink_to(launcher.ROOT / 'customer-controls.css')
            with self.assertRaisesRegex(ValueError, 'regular file'): load_files(root)

    def test_http_all_resources_mime_boundaries_and_private_paths(self):
        files = load_files()
        with ThreadingHTTPServer(('127.0.0.1', 0), RecoveryHandler) as server:
            server.recovery_files = files
            thread = threading.Thread(target=server.serve_forever, daemon=True); thread.start()
            base = 'http://127.0.0.1:' + str(server.server_port)
            try:
                for path, expected in files.items():
                    with urllib.request.urlopen(base + path) as response:
                        self.assertEqual(response.status, 200); self.assertEqual(response.read(), expected)
                        self.assertEqual(response.headers['Cache-Control'], 'no-store'); self.assertEqual(response.headers['Referrer-Policy'], 'no-referrer'); self.assertEqual(response.headers['X-Content-Type-Options'], 'nosniff')
                        expected_csp = "default-src 'none'; script-src 'none'; connect-src 'none'; worker-src 'none'" if path == '/browser-integration/beneficiary-discovery.worker.js' else None
                        self.assertEqual(response.headers.get('Content-Security-Policy'), expected_csp)
                        if path.endswith('.css'): self.assertEqual(response.headers['Content-Type'], 'text/css; charset=utf-8')
                for path in ['/../README.md', '/%2e%2e/README.md', '/%252e%252e/.git/config', '/test-support/frozen-source.json', '/independent-recovery/offline-wallet.mjs', '/browser-integration/package-lock.json', '/.env', '/wallet.dat', '/browser-integration/professional-verification-diagnostic.html', '/customer-controls.css?x=1']:
                    with self.assertRaises(urllib.error.HTTPError) as caught: urllib.request.urlopen(base + path)
                    self.assertEqual(caught.exception.code, 404)
                for headers in [{'Host':'unrelated.invalid'}, {'Origin':'https://unrelated.invalid'}]:
                    with self.assertRaises(urllib.error.HTTPError) as caught: urllib.request.urlopen(urllib.request.Request(base+'/', headers=headers))
                    self.assertEqual(caught.exception.code, 403)
                with self.assertRaises(urllib.error.HTTPError) as caught: urllib.request.urlopen(urllib.request.Request(base+'/', data=b'synthetic-public-only'))
                self.assertEqual(caught.exception.code, 405)
            finally: server.shutdown(); thread.join()
