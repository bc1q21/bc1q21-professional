"""Retained public-only browser recovery; loopback desktop server, never a signer."""
import argparse
import hashlib
import http.server
import json
import pathlib
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent
INTEGRITY_FILE = 'test-support/standalone-recovery-integrity.json'
FILES = (
    'recipient-gift-specific-prototype.html', 'browser-integration/creator-browser.bundle.js',
    'beneficiary-browser.mjs', 'beneficiary-browser-engine.mjs',
    'browser-integration/beneficiary-discovery.worker.js', 'browser-transaction-network.mjs',
    'bitcoin-fees.mjs', 'network-profiles.mjs', 'creator-independent-service.mjs',
    'camera-ownership.mjs', 'assets/original/bc1q21-logo.png', 'bitcoin-service-evidence.mjs',
    'bitcoin-price.mjs', 'customer-background.mjs', 'creator-browser-common.mjs',
    'customer-controls.css',
)

def load_files(root=ROOT):
    guards = json.loads((root / INTEGRITY_FILE).read_text(encoding='utf-8'))
    if set(guards) != {'Professional/' + name for name in FILES}:
        raise ValueError('Recovery integrity manifest does not match runtime allowlist')
    files = {}
    for name in FILES:
        path = root / name
        if path.is_symlink() or not path.is_file():
            raise ValueError('Recovery runtime must be a regular file: ' + name)
        data = path.read_bytes()
        if hashlib.sha256(data).hexdigest() != guards.get('Professional/' + name):
            raise ValueError('Recovery runtime integrity mismatch: ' + name)
        files['/' + name] = data
    return files

class RecoveryHandler(http.server.BaseHTTPRequestHandler):
    # Immutable, verified startup bytes. Never accept account data or signatures server-side.
    def do_GET(self):
        host = self.headers.get('Host', '')
        allowed = ('127.0.0.1:' + str(self.server.server_port), 'localhost:' + str(self.server.server_port))
        origin = self.headers.get('Origin')
        if host not in allowed or (origin and origin != 'http://' + host):
            self.send_error(403); return
        url = urllib.parse.urlsplit(self.path)
        if url.query or url.fragment:
            self.send_error(404); return
        name = urllib.parse.unquote(url.path)
        if name == '/': name = '/recipient-gift-specific-prototype.html'
        data = self.server.recovery_files.get(name)
        if data is None:
            self.send_error(404); return
        suffix = pathlib.PurePosixPath(name).suffix
        mime = {'.html':'text/html; charset=utf-8', '.js':'application/javascript',
                '.mjs':'application/javascript', '.png':'image/png',
                '.css':'text/css; charset=utf-8'}[suffix]
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        if name == '/browser-integration/beneficiary-discovery.worker.js':
            self.send_header('Content-Security-Policy',
                "default-src 'none'; script-src 'none'; connect-src 'none'; worker-src 'none'")
        self.end_headers(); self.wfile.write(data)
    def do_POST(self):
        self.send_error(405, 'Static recovery server accepts no customer data')
    def log_message(self, *_):
        pass

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8766)
    args = parser.parse_args()
    if not 1024 <= args.port <= 65535: parser.error('Use an unprivileged local port')
    data = load_files()
    with http.server.ThreadingHTTPServer(('127.0.0.1', args.port), RecoveryHandler) as server:
        server.recovery_files = data
        print('Standalone recovery: http://127.0.0.1:' + str(args.port) + '/')
        print('Network follows the verified runtime profile. Recovery words stay on hardware. Ctrl+C stops the local viewer.')
        server.serve_forever()

if __name__ == '__main__':
    main()
