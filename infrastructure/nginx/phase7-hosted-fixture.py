"""Minimal actual nginx fixture for the candidate Professional HTTP header map.
No production server, TLS credential, external endpoint or Bitcoin access."""
import contextlib
import http.client
import shutil
import socket
import subprocess
import tempfile
import time
from pathlib import Path
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
def main():
    nginx=shutil.which('nginx')
    if not nginx:raise RuntimeError('nginx unavailable')
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
    with tempfile.TemporaryDirectory() as tmp:
        t=Path(tmp);(t/'logs').mkdir()
        (t/'nginx.conf').write_text(f"""pid {t}/nginx.pid;
error_log {t}/logs/error.log;
events {{ worker_connections 64; }}
http {{
    access_log off;
    client_body_temp_path {t}/client;
    proxy_temp_path {t}/proxy;
    fastcgi_temp_path {t}/fastcgi;
    uwsgi_temp_path {t}/uwsgi;
    scgi_temp_path {t}/scgi;
    include {HERE}/professional-csp-map.conf;
    server {{
        listen 127.0.0.1:{port};
        root {ROOT}/Professional;
        index index.html;
        add_header Content-Security-Policy $bc1q21_professional_csp always;
        add_header Permissions-Policy "camera=(self), microphone=(), geolocation=()" always;
        add_header Referrer-Policy "no-referrer" always;
        add_header Strict-Transport-Security "max-age=63072000" always;
        location / {{try_files $uri $uri/ =404;}}
    }}
}}""")
        cmd=[nginx,'-p',str(t)+'/', '-c',str(t/'nginx.conf')]
        subprocess.run(cmd+['-t'],check=True)
        p=subprocess.Popen(cmd+['-g','daemon off;'])
        try:
            for _ in range(50):
                try:
                    with socket.create_connection(('127.0.0.1',port),timeout=0.2):break
                except OSError:time.sleep(.1)
            for route in ['/','/creator.html','/customer-walkthrough.html','/funding-workspace.html','/jade-signing-workspace.html','/finish-workspace.html','/recipient-gift-specific-prototype.html','/retail-mirror/','/browser-integration/beneficiary-discovery.worker.js']:
                c=http.client.HTTPConnection('127.0.0.1',port,timeout=4)
                with contextlib.closing(c):
                    c.request('HEAD',route);r=c.getresponse()
                    assert r.status==200,(route,r.status)
                    assert len([v for k,v in r.getheaders() if k.lower()=='content-security-policy'])==1
                    policy=r.getheader('Content-Security-Policy')
                    assert "frame-ancestors 'self'" in policy and 'localhost' not in policy,route
                    assert r.getheader('Permissions-Policy')=='camera=(self), microphone=(), geolocation=()'
                    assert r.getheader('Referrer-Policy')=='no-referrer'
            print('PASS: nginx hosted header fixture for eight pages and worker')
        finally:p.terminate();p.wait(timeout=10)
if __name__=='__main__':main()
