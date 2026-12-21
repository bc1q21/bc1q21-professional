# Independent verifier release qualification

The verifier is optional public-only review software. It is not a wallet, signer, broadcaster or chain validator. The transaction-building website is not an independent trust anchor. This process does not change the website, Bitcoin signing, or the existing recovery system.

## Build and review

Use a trusted CPython 3.12 installation. Select the Windows x64 wheel first; the Linux x64 package is available for laboratory qualification. Obtain the exact wheel separately in a connected environment. Its version and SHA-256 are pinned in build-verifier-candidate.py and must match the published PyPI release files for coincurve 21.0.0. Review upstream provenance and license inside the wheel before redistribution. This is a checksum comparison, not a full independent Sigstore attestation validation. No private wallet data is included.

Run from this directory, with the wheel already downloaded:

    python -B build-verifier-candidate.py windows-x64 PATH_TO_WHEELS verifier-candidate.zip

The archive is a deterministic, allowlisted candidate, not an authenticated release. Review its exact contents and recorded SHA-256. The included fixture is a public synthetic test descended from an intentionally invalid funding ancestor. It must never be signed or broadcast.

## Owner-controlled authentication

Use a dedicated Ed25519 OpenSSH file-signing key, kept outside the website, source repository, deployment account and CI. Do not reuse a Bitcoin key or VPS SSH login key. Only the owner creates, stores and backs up the passphrase-protected private key; no private key is transmitted.

After explicit owner acceptance of the exact archive, sign that archive with OpenSSH's file-signing operation, namespace funding-verifier@bc1q21.com. For example:

    ssh-keygen -Y sign -f PATH_TO_OWNER_PRIVATE_KEY -n funding-verifier@bc1q21.com verifier-candidate.zip

For customers, establish the owner public key/fingerprint through a trusted channel independent of the transaction website and download location; a public key bundled with the archive is insufficient. Keep a trusted allowed-signers file locally, with the approved Ed25519 public key and the namespace restriction:

    bc1q21-verifier namespaces="funding-verifier@bc1q21.com" ssh-ed25519 TRUSTED_PUBLIC_KEY_BASE64

The line above is a format example, not a usable key. Verify exact ZIP bytes before extraction, using a command shell that supports binary stdin redirection (Windows cmd.exe or a Unix shell):

    ssh-keygen -Y verify -f allowed-signers -I bc1q21-verifier -n funding-verifier@bc1q21.com -s verifier-candidate.zip.sig < verifier-candidate.zip

Stop on any failure. Do not substitute a hash supplied by the website. Check version against the independently known approved release and reject revoked keys or obsolete packages. Keep a signed release ledger and communicate key changes independently.

## Platform acceptance (Windows x64)

After successful archive authentication, extract to a fresh folder on the trusted offline Windows 11 device. Using a previously authenticated CPython 3.12 installation and PowerShell from the extracted folder:

    py -3.12 -m venv .venv
    .\.venv\Scripts\python.exe -m pip install --no-index --find-links wheels --require-hashes -r requirements.txt
    .\.venv\Scripts\python.exe -B verify-funding-self-test.py

Expect PASS for the synthetic match and altered-fee rejection. No network access or Bitcoin interaction is required. If Python, OpenSSH signature support or the pinned wheel is unavailable, stop rather than silently switching dependencies.

Before a customer release, record owner signature verification, wrong-key/tamper rejection, Windows offline install and smoke test, release version, exact archive hash and approved signer fingerprint. Until these are actually performed, remain a candidate. See VERIFY-FUNDING.md for realistic usage and limitations.
