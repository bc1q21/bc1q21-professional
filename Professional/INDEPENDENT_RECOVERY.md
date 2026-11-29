# Independent gift recovery

This release remains **Regtest-only**. Mainnet source logic is exercised only in
isolated synthetic tests; this is not permission to use real Bitcoin.

## What to retain

Keep a verified copy of the qualified public Professional source release, its full
checksum inventory, LICENSE/NOTICE/third-party and asset notices, these instructions,
and the already generated browser bundles/worker. The bundled dependencies are
sufficient for browser operation without Node/npm, GitHub or bc1q21 at recovery time.
Retain the pinned package lockfile and dependency source/tarballs or an independently
obtained verified package cache if offline rebuilding is required. Runtime bundles
are not a substitute for keeping the corresponding source/licensing material.
Do not rely on a future download remaining available. A future qualified Mainnet
release must be retained before creating real gifts; today's Regtest source is not
an automatically enabled Mainnet recovery application.

Required secret: the dedicated gift wallet's same 12 words, with no additional BIP39
passphrase under the supported setup. In the normal workflow keep words on trusted offline signing hardware. Never enter
words into a browser, ChatGPT, this local server or a networked software wallet.
Emergency recovery without any hardware manufacturer is separately provided by the
[offline recovery tool](independent-recovery/README.md), on a trusted physically offline computer. Public account QR is different from SeedQR: never scan a
seed QR into the viewer. Saved public recovery packages are optional, not secrets and
not mandatory proprietary creator records.

## Normal hardware viewer without the website

From the retained source, using existing Python 3 and a modern browser:

```text
python Professional/standalone_recovery.py
```

Open `http://127.0.0.1:8766/`. This is a local desktop viewer, not an InterServer
service. If that port is occupied, stop and resolve the conflict; the launcher will
not stop another process. A different `--port` may require separately approved local
adapter CORS permission; the default matches the established preview origin.

The launcher verifies and serves only twelve individually listed runtime assets from
memory, not repository files or directories generally. It rejects POST, foreign origins
and unknown paths. No seeds, accounts, signatures or transaction data are uploaded to
it. Browser state is memory-only. Ctrl+C closes the local static viewer. The browser
contacts only the independently selected Bitcoin service for chain queries/explicit
submission; it does not need the original creator, bc1q21 website, coordinator or database.
Do not install a system service or change production settings to use this tool.

1. Restore Wallet B on trusted air-gapped Jade Plus/qualified compatible hardware.
   Import only its public account QR or saved public-account frames into the viewer.
2. Enter the independently selected correct-network Bitcoin service URL. Verify its
   network/genesis. Current Regtest URL is the existing local adapter; Mainnet service
   compatibility/CORS remains a future qualification gate. No automatic provider switch.
3. Find gifts. Confirmed locator history is paginated completely or fails explicitly.
   Pending locator transactions are counted but excluded until confirmation; the viewer
   says so. A result is not a claim of complete mempool or arbitrary-wallet discovery.
4. Select mature, unspent releases from one gift. Multiple matured releases of that
   gift may be accumulated. Review exact payout, destination, fee and locktime. If
   uneconomical, wait for lower fees/more releases; no separate wallet pre-funding.
5. Explicitly authorize the exact PSBT, scan it into Jade, compare the transaction
   on the device and approve only a correct request. Capture the signed response.
   The viewer verifies exact bytes/signatures and fresh eligibility. Expired signing
   authorization can be explicitly renewed for the same retained response, without
   rescanning/signing again. Authorization remains five minutes, cameras user-controlled.
6. Save the verified signed claim privately. Explicitly choose submission only after
   review. Unknown submission means observe/reconcile, never automatically resend.
   Refresh confirmation and inventory. No browser action can mine or advance Mainnet time.

## Published protocol

BIP39 seed/BIP32 public derivation, Single Sig Native SegWit account zero. Mainnet
origin `m/84'/0'/0'`; supported historical Regtest origins include coin type zero and
one. Account exports are normalized to a depth-three account-zero xpub plus exact
origin/master fingerprint. Funding `/0/0`, change and claim destination `/0/1`;
release keys `/1/0` through `/1/23`. Locator indices 1–20 are `/0/(index+2)`, normally
index 1 (`/0/3`), with a 546-sat P2WPKH discovery output in the creator transaction.
Use address HISTORY, including spent locators, not merely its current UTXOs.

For each candidate creator transaction, verify TXID/raw bytes and match P2SH outputs
against `PUSH(timestamp) OP_CHECKLOCKTIMEVERIFY OP_DROP PUSH(pubkey) OP_CHECKSIG`.
Dates are UTC midnight, bounded 1985-11-06 through 2105-12-31. Matching is local over
24 release keys/date bounds; blocks do not reveal an unspent P2SH redeem script.
The protocol reconstructs it. Candidate matching is bounded to 10,000 outputs; history
pagination is bounded to 100 pages per locator and throws on exhaustion/duplicates.
Outputs beyond the published account/date/index/profile bounds are not covered.

Full chain data plus this exact protocol and seed contains the information needed;
current code uses independent address-history indexing. Efficient arbitrary full-node
raw-block discovery is not implemented here. Preserve access to full historical
transactions; a pruned node alone may lack them. An ordinary BIP39/BIP84 wallet may
show unlocked balance but is NOT demonstrated to discover/redeem these CLTV outputs.

Claim `nLockTime` is maximum selected release timestamp, sequence `0xfffffffd`.
Eligibility requires verified service MTP strictly greater than locktime, confirmed
funding and unspent outpoints. Fees are estimated separately from exact prepared fees;
no signed transaction is repriced. Claim outputs pay the chosen wallet destination,
not another service fee. Signed parent transaction witness may be stripped by Jade;
only the original parent or its exact witness-stripped form is accepted.

## Policy changes and trust limits

Recovery of an already funded output validates its historical script/value, recipient
keys, chain evidence, exact claim and signatures. It does not require today's service
wallet approval. Optional historical packages validate their actual historical service
output/ledger; they are not current creator fee authorizations. Creator preparation
still requires the exact approved current service policy. Rollbacks/application updates
must preserve supported protocol readers. Software copies cannot redeem future protocol
variants they do not understand; no unbounded compatibility promise is made.

External service JSON is untrusted and validated for consistency. Genesis/raw TXID/
script verification does not independently establish proof of work or honest MTP/UTXO
reports. A malicious service can lie or censor; Bitcoin consensus still enforces CLTV
and signatures. M6 must qualify live API/CORS/availability/rate limits and the selected
provider's actual endpoint behavior. No bc1q21 proxy or additional secrets are introduced.

Synthetic standalone replay demonstrates discovery, maturity gating, claim construction,
software-fixture signature verification, mocked submission/confirmation and spent-output
reconciliation without hosted bc1q21 or creator records. It is NOT physical Jade restore,
real blockchain acceptance or Mainnet qualification. No seed intake or software signing is provided by the customer viewer. The separate
emergency terminal program performs offline private-key operations; it is never loaded
by the hosted application. Its only secret input is the same 12 English words, without
a BIP39 passphrase. Its independent Python reference uses the published protocol and
public chain data, not application imports. See its instructions and qualification limits.
