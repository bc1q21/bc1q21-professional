# Air-gapped public-wallet import hardening

This package retains the hosted watch-only creator/beneficiary architecture and
separate offline signer. It changes input validation, camera privacy controls,
visible security instructions and connection-policy containment. It does not
change transaction construction, fees, service destination, CLTV, signatures,
recovery, network selection, financial history or deployment approval.

## Public input specification

Supported intake is a bounded Jade `crypto-account` or `crypto-hdkey` UR, single
or multipart. A historical single tag303 wrapper on `crypto-hdkey` is
explicitly supported as well as the canonical untagged root. The account has exactly a root fingerprint and one Native SegWit
public descriptor: tag404/tag303, optionally wrapped in the historical explicit
tag308. HD-key fields are public key3, chain code4, origin6; optional false
master/private flags1/2, Bitcoin/network metadata5 and parent fingerprint8 are
validated. Origin is tag304 with the exact hardened BIP84 Mainnet/Testnet account0
path, root fingerprint and depth3. Coin metadata is tag305 and must agree.
The application retains its existing active-network validation after decoding.
Unknown keys, descriptor policies/tags, arbitrary names/notes/children, ambiguous
accounts, malformed types, trailing CBOR and concatenated distinct messages fail
closed. Two historical capture-tool header lines remain explicitly recognized;
arbitrary comments are not silently discarded. All multipart frames, including
redundancy after completion, must reproduce the same bounded decoded message.

Private flags/keys and recognizable SeedQR, CompactSeedQR, phrase, entropy,
extended private key, WIF, private descriptor and private-seed UR formats receive
a generic exposure warning without echoing their contents. This classification
uses structural validation as well as conservative recognizable-format checks.
It never derives recovery words or spending keys. Some other unsupported binary
16/32-byte QR data can receive the same precautionary warning. Covert private
material in otherwise valid public-looking byte fields cannot be universally
detected; a legitimate chain code is public data, not proof of its provenance.

## Camera and file privacy

Both wallet connection screens visibly instruct the customer to choose Jade Plus
**Export Xpub**, never Export Backup, SeedQR, CompactSeedQR or recovery words,
before camera or file controls. No additional acknowledgement is introduced.
The signed camera accepts only signed-transaction UR transport. Recognizable
private data stops capture and displays the exposure warning; other wrong-format
QRs stop with a generic instruction. Valid incomplete animation continues.
Recognized exposure creates a persistent page alert and withdraws current signing
and automatic-send grants without changing the exact prepared transaction or
retained receipts. It cannot reverse an already submitted transaction.
Tracks, decoder/frame state and canvases are cleared on completion/cancel/error;
mutable temporary image/file buffers are cleared where owned, and file inputs
release selected files. Legitimate verified signed receipts remain deliberately
available under existing exact-transaction/session safeguards.

Pixels and decoded data necessarily enter the computer before classification.
Cleanup is not guaranteed erasure of immutable strings, garbage-collected heaps,
media/GPU/OS buffers, extensions or crash dumps. Rejection does not reverse
exposure. A compromised browser can lie about transactions or broadcast an exact
retained signed transaction; signatures do not acquire the app's expiry deadline.
Independent hardware review and never exposing private backups remain essential.

## Connection policy

The four transaction-capable HTML policies replace general HTTPS with explicit
`https://blockstream.info/api/`, `https://mempool.space/api/` and the specific
`https://api.coinbase.com/v2/exchange-rates` pricing endpoint. Existing same-origin
permissions are retained where present; other directives and worker/module/PDF
requirements are preserved. The planner already had the narrow pricing exception.
No new provider, runtime endpoint or fallback is introduced.
Pre-existing loopback port compatibility remains for independently operated
Regtest adapters and isolated ephemeral tests; Mainnet service selection still
rejects loopback through the existing network profile. No wildcard external
HTTPS destination is added. CSP is defense in depth, not proof against all
possible disclosure channels or a server compromise changing HTML.

No nginx or deployment-setting change is implemented. Actual response policies
can only further restrict HTML policy; their current authenticated values remain
an owner verification checkpoint. Last accepted header evidence reported no
server CSP. Do not assume that remains independently verified indefinitely.

## Qualification and owner acceptance

Use synthetic public/disposable fixtures for private-format rejection; never
scan a real private backup as a test. Automated qualification covers strict
complete schemas, private/mixed/trailing/nested cases, legitimate multipart and
signed responses, camera shutdown/cleanup, non-sensitive diagnostics, no
unexpected persistence/transmission, warning visibility/responsiveness, approved
and blocked CSP connections, exact signing/grants and existing full regressions.
Existing private physical-capture skips remain disclosed.

After separately approved protected deployment: verify hosted static hashes and
effective headers; visually check creator/beneficiary warnings at desktop/mobile;
use an **unfunded disposable** Jade account's Export Xpub to confirm the actual
installed firmware export remains compatible. A verbal model/firmware/menu/status
report is sufficient; no device photograph, seed, personal xpub, funding or new
lifecycle is required. Check clean-profile storage/network behavior and allowed
provider/blocked unauthorized fetches. This supplies fresh hosted/device evidence,
not another Bitcoin financial qualification. No final unconditional runtime or
physical-security verdict is implied before those outstanding checks.

Authoritative terminology: [Blockstream Xpub Export](https://help.blockstream.com/blockstream-jade/faqs/which-xpub-export-settings-should-i-use),
[Blockstream SeedQR warning](https://help.blockstream.com/blockstream-jade/faqs/what-is-a-seedqr),
[Blockstream QR account export source](https://github.com/Blockstream/Jade/blob/2e03d3075232e8c344ba56a6e52f56e25c3ec932/main/qrmode.c#L207).
