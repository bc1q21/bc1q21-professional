# Shared Mainnet service-fee destination

Retail's `Frontend/service-fee-address.js` in `bc1q21/bc1q21` is the only
manually maintained address. Professional consumes an immutable generated snapshot,
not remote JavaScript or a runtime configuration endpoint. Regtest continues to
use its existing disposable key policy. Neither platform's fee formula changes.

## Approval and independent activation gate

The immutable MAINNET_SERVICE_APPROVAL source record binds the owner's explicit
approval to the exact configuration digest. Its evidence method is owner-reported
BlueWallet wallet-history verification (November 29, 2026), not hardware or independent
cryptographic ownership proof. The generated candidate keeps approved/ownership flags
false: candidate generation alone never grants approval. The approval helper validates
the separate decision; currentServiceDestination still rejects a Mainnet profile
override in the independently Regtest-pinned build. Future changed configuration
bytes generate a pending approval record rather than inheriting approval. Recording
an approval decision is not a second manual address entry or automatic deployment.

Mainnet service output uses address/script/policy digest without service fingerprint,
origin, xpub or secrets. Historical recovery validates actual old funded service
outputs without requiring the current creator policy. Creator construction still
requires the exact current approved policy. Mainnet activation/physical qualification
remain separate gates. See INDEPENDENT_RECOVERY.md and M4_QUALIFICATION.md.

## One-edit release preparation

1. Change the address once in Retail's existing authoritative file. Use a canonical
   lowercase Mainnet native SegWit P2WPKH address. Other script types require separate
   review, including fee-size implications.
2. Review the exact source commit and its configuration SHA-256. Source revision
   and digest are integrity inputs, not another address entry or ownership proof.
3. From the Professional checkout, run the preparation tool with a local Retail
   checkout/cache containing that exact commit and its official origin:

   ```text
   node --experimental-loader=./Professional/recovery-proof/dependency-loader.mjs Professional/prepare-shared-service-release.mjs RETAIL_CHECKOUT EXACT_RETAIL_COMMIT REVIEWED_CONFIG_SHA256 NEW_REVIEW_DIRECTORY
   ```

   Existing locked build dependencies must already be available. This command does
   not install packages, fetch Git, change repositories, commit, push or deploy.
   It disables Git replacement-object interpretation, reads exact regular-file Git
   blobs, strictly parses one literal assignment,
   validates checksum/network/script, computes Retail's SRI and generates the
   Professional snapshot, three in-memory browser builds, bundle provenance and
   integrity-guard updates. Existing frozen inputs are verified before generation;
   a changed input stops preparation instead of receiving a fresh approved hash.
   Output goes to a new directory outside both repositories.
   An existing output directory or symlinked output parent is rejected.
4. Review `PREPARATION.json` and the two overlays. Retail's overlay changes only
   the SRI in its HTML; its authoritative address edit is already in the reviewed
   source commit. Professional's overlay contains generated files. Preparation
   preserves unrelated guards; ordinary approved source changes require their
   own integrity review. Before applying the Retail HTML overlay, require the
   target HTML SHA-256 to match PREPARATION.json inputIntegrity.retailHtmlSha256;
   otherwise regenerate against the newer reviewed source commit. This prevents
   overwriting unrelated newer Retail edits. The corresponding Professional input
   guard manifest must also match its recorded input hash. Run each platform's
   applicable tests before committing.
5. Apply the reviewed overlays through each repository's normal PR process. Each
   production deployment retains its own protected owner approval. This tool does
   not create PRs, run workflows, authorize destinations or activate a release.
6. After each approved deployment, independently confirm the exact deployed
   configuration digest/address and a prepared service-output script. Do not
   broadcast a transaction merely to verify configuration.

There is no second manual address entry, shared deployment credential, new customer
step or shared runtime dependency. A fixed release does not watch for new addresses.
A fresh wallet query is never sent to Retail by this mechanism.

## Failure, partial deployment and rollback

Source unavailable, wrong repository/commit/digest, malformed configuration, bad
checksum, wrong network, unsupported script or missing/ambiguous SRI stops preparation.
Never substitute an arbitrary address or silently use a cached candidate as current.
Existing deployed releases are unaffected. Partially written review output is not
an installable approval; discard it only with appropriate local authorization and
retry into a different new directory after resolving the cause.

A deployment failure leaves/restores that platform's previous authorized release.
During staggered deployments, both websites may intentionally show different
versioned address snapshots. This is not instantaneous propagation. Record both
release versions; retain control of both receiving wallets until prior sessions
and transactions have been reconciled. The receiving service must continue to
recognize payments to previously approved destinations. A compromised old address
requires a separately approved incident response, not silent transaction rewriting.

Roll back an application to its previously authorized immutable release using its
existing deployment procedure. Never restore another platform's files or credentials.
Reconcile the corresponding policy version after rollback before new transactions.

An address policy is part of the wallet/request identity: the Mainnet address/script
record carries its policy digest. Current wallet guards recompute exact registration;
transaction digests, output verification and signatures bind exact bytes. No runtime
policy-replacement API exists. A different adopted policy invalidates affected
unsigned registration/preparation/authorization rather than editing transaction
outputs. Existing signed transactions must remain byte-identical; adoption cannot
redirect their outputs. Qualification of old-policy Mainnet recovery belongs to M4
and final Mainnet acceptance. This stage does not claim that qualification complete.

## Future checkpoints

- The owner-approved destination is recorded with its actual owner-reported evidence
  method. Future changed destinations require explicit owner approval; candidate
  generation never grants it. Mainnet activation is independent.
- M4 qualifies recovery of historical policy versions without requiring the current
  service destination; do not reject a valid historic gift just because fees moved.
- M7 reconciles changed bundle bytes, provenance, allowlist checksums and existing
  Coinbase CSP requirements. The three new policy source modules are included in
  existing bundles, not additional standalone website dependencies. No new runtime
  file path or network/CSP exception is required. Build/preparation tools and this
  documentation are not website runtime assets.
- Existing protected production approvals and GitHub Actions policy are unchanged.

## Trust and rollback limits

Snapshot hashes establish content consistency, not wallet ownership or independent
proof that an arbitrary supplied commit was approved. The source commit/digest must
come from the reviewed source, and final release bytes remain subject to owner
production approval. A local origin URL by itself is not remote authentication.
Retail's JavaScript global is not a security boundary against an already compromised
same-origin script; SRI protects loading bytes, not arbitrary browser compromise.
Neither application can protect a transaction review on a compromised browser.

Rollback restores a previously authorized policy, not necessarily the newest one.
There is no revocation registry or automatic emergency address retirement mechanism.
If an old destination is compromised, do not deploy or roll back to it. Stop new
creation until the owner approves the incident response. Mainnet remains gated;
old-policy Mainnet recovery and signed-transaction portability need M4 qualification.
