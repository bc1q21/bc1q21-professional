"""Build a deterministic unsigned review ZIP from pinned local wheels; no network."""
import argparse
import hashlib
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent
WHEELS = {
    'windows-x64': ('coincurve-21.0.0-cp313-cp313-win_amd64.whl', '54d9500c56d5499375e579c3917472ffcf804c3584dd79052a79974280985c74'),
    'linux-x64': ('coincurve-21.0.0-cp312-cp312-manylinux_2_17_x86_64.manylinux2014_x86_64.whl', '1b04778b75339c6e46deb9ae3bcfc2250fbe48d1324153e4310fc4996e135715'),
}
FILES = ('VERIFY-FUNDING.md', 'verify_funding.py', 'reference_public.py',
         'verify-funding-self-test.py', 'verify-funding-self-test-vector.json')
def sha(data):
    return hashlib.sha256(data).hexdigest()
def build(platform, wheel_dir, output):
    name, expected = WHEELS[platform]
    version = '3.13' if platform == 'windows-x64' else '3.12'
    wheel = (wheel_dir / name).read_bytes()
    if sha(wheel) != expected:
        raise SystemExit('STOP: pinned wheel hash mismatch')
    files = {name: (ROOT / name).read_bytes() for name in FILES}
    files['wheels/' + name] = wheel
    files['requirements.txt'] = ('coincurve==21.0.0 --hash=sha256:' + expected + '\n').encode()
    files['CANDIDATE.txt'] = (f'Unsigned bc1q21 offline verifier candidate for CPython {version} {platform}.\n'
        'Do not use with real Bitcoin until owner-authenticated and platform-qualified.\n'
        'Verify the exact archive using a separately trusted owner signing key before extraction.\n'
        f'Use an already trusted Python {version} installation, then offline: python -m venv .venv\n'
        'Install with the venv interpreter: -m pip install --no-index --find-links wheels --require-hashes -r requirements.txt\n'
        'Run with the venv interpreter: -B verify-funding-self-test.py\n').encode()
    files['SHA256SUMS'] = ''.join(f'{sha(data)}  {name}\n' for name, data in sorted(files.items())).encode()
    with ZipFile(output, 'x', compression=ZIP_DEFLATED, compresslevel=9) as z:
        for name, data in sorted(files.items()):
            entry = ZipInfo(name, date_time=(2026,12,21,0,0,0))
            entry.compress_type = ZIP_DEFLATED
            entry.external_attr = 0o100644 << 16
            z.writestr(entry, data)
    print(sha(output.read_bytes()), output.name)
if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('platform', choices=WHEELS)
    p.add_argument('wheel_directory', type=Path)
    p.add_argument('output', type=Path)
    a = p.parse_args()
    build(a.platform, a.wheel_directory, a.output)
