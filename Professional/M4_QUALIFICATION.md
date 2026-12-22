# M4 qualification and remaining gates (historical)

This records the pre-launch M4 test baseline, not the current production state. See [current production and acceptance](docs/CURRENT_PRODUCTION_AND_ACCEPTANCE.md).

Mainnet remains disabled in network-profiles.mjs. The Mainnet service destination
approval is owner-reported BlueWallet history verification, not hardware verification
or independent cryptographic proof. Changing its source digest loses approval.

## Independent recovery requirement

The 12 English BIP39 words (no additional passphrase) are the only secret input.
The original device, manufacturer, account export, gift card, transaction ID and creator
records are not required. Public blockchain history and independently executable public
software are required. The normal hosted experience still uses air-gapped hardware;
no hosted seed-entry field or normal hot-wallet option has been added.

Executed synthetic tests reconstruct accounts from words, discover locator and markerless
same-wallet gifts, enforce maturity, construct and sign a claim, verify signatures,
and reconcile mocked submission/confirmation. A separately implemented Python/OpenSSL
reference reconstructs scripts and signs without importing the application; the existing
Node verifier independently accepts its exact signed transaction. This demonstrates a
second implementation, not an independent external developer audit.

Actual isolated Bitcoin Core Regtest qualification subsequently passed in an
owner-executed Windows run using Core 31.1.0, Python 3.13.15 and Node 24.18.0.
The owner verified the qualification ZIP and internal checksums. The supplied receipt
records three discovered releases, application immature rejection, independent Core
non-final rejection, exact payout-script verification, confirmed redemption of 99602
sats with a 398-sat fee, and later releases unspent. The owner reports mempool observation
at height 114 and confirmation at height 115. No original hardware, creator records,
account exports, real recovery words or bc1q21-hosted service was required. This is
owner-executed actual-node evidence, not a Core run independently executed by Codex.
It closes the M4 actual Regtest acceptance gate; it does not qualify Mainnet or establish
an external developer audit. The Windows transfer kit includes its separately documented
bundled test-runner adapter; the source runner itself was not independently run here.
No repeat of the accepted exercise is required.

## Controlled node qualification

After reviewing the runner, use an existing trusted bitcoind executable with
`python Professional/independent-recovery/tests/qualify_core.py --bitcoind ABSOLUTE_BINARY`.
It creates a NEW disposable datadir, isolated network-disabled Regtest node, local RPC
cookie, mining wallet and synthetic gift. It must never target an existing datadir/node.
Expected: immature rejection, MTP strictly beyond first release, software recovery from
words, testmempoolaccept, controlled broadcast/confirmation, later releases unspent and
immature. Only disposable Regtest funding is permitted. Retain the public result receipt;
never publish real wallet records or RPC cookies. This runner is optional integration,
not part of the network-free default suite. Inspect output and cleanup on interruption.

## Remaining integration stages

M5: stale instructions/status messages, QR spacing and cosmetics remain deferred.
M6: actual independent service CORS, endpoints, availability, rate limits, fee freshness,
and honest-chain trust limits; default/optional test environments and CI qualification.
M7: reconcile bitcoin-service-evidence.mjs and all changed module/bundle hashes with
the static allowlist, CSP and retained recovery distribution. Offline private-key tools
must NOT enter the hosted allowlist or browser bundles. No server policy changed here.

Ordinary wallet software is not automatically a Professional CLTV recovery reader.
Discovery bounds, old separate-wallet/markerless gifts and secure offline handling are
explicitly documented in independent-recovery/README.md. Mainnet remains unqualified.
