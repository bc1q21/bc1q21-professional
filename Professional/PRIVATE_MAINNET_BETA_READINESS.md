# Private Mainnet beta readiness — inactive review candidate

The hosted application remains pinned to Regtest. A generated Mainnet service-fee
snapshot, a URL, imported public account or recovery record, or browser storage
cannot authorize Mainnet. Hosted funding inspection and submission additionally
reject Mainnet before making network requests. This is a source-controlled stop,
not customer authentication. Independent offline recovery is deliberately unaffected.

## Accepted architecture

A fresh dedicated gift wallet is created offline on Jade Plus: Single Sig, Native
SegWit, account 0, 12 English recovery words, no additional BIP39 passphrase. An
external personal wallet only supplies funding. Mainnet uses `m/84'/0'/0'`;
Regtest uses the accepted testing origins. Device address acknowledgement is
user-reported. Exact transaction signatures are verified cryptographically.
The payout remains the dedicated gift account's unrestricted `/0/1` address.
Repeated payout-address use is a deferred privacy consideration, not a new
external destination requirement.

The approved service destination remains bound to the reviewed Retail source
revision, strict configuration parser, digest, generated snapshot and independent
address/script validation. Owner-reported wallet-history verification and explicit
destination approval are recorded in the existing policy. They are not hardware
verification or independent cryptographic proof of ownership.

## Required before activation

1. Qualify the actual hosted browser against the explicitly selected provider:
   Blockstream Esplora preferred, mempool.space only as an explicit alternative.
   Check CORS, HTTPS, genesis, tip/median time, history pagination, raw transactions,
   UTXOs/outspends, confirmations, fee response validation, rate limits and failures.
   A read-only check cannot qualify actual transaction submission; that remains a
   tightly budgeted pilot acceptance item. Never silently switch providers or retry
   an uncertain broadcast. Cloud outbound restrictions have prevented live
   qualification; documented APIs and synthetic tests do not close this item.
2. Confirm fresh Coinbase pricing and the existing freshness/stale/unavailable
   behavior in the actual browser. BTC planning must remain available without USD.
3. Physically check the Mainnet gift account and complete receiving address on Jade.
   Regtest/Testnet representation qualification does not establish Mainnet hardware
   compatibility by itself. No recovery words enter the hosted browser.
4. Independently validate the actual, still-unfunded gift backup using the offline
   procedure below. Existing disposable actual-Core qualification remains accepted.
5. Independently verify owner-only hosted access before exposing a Mainnet-enabled
   candidate. Existing general beta password protection is not proof that only the
   owner can participate. Enforce this at the existing server authentication boundary
   under separate authorization, preserving Retail isolation. A client-side PIN or
   public-source flag cannot enforce identity or stop modified copies.
6. Approve an exact pilot budget. Proposed review ceilings: principal 10,000 sats,
   total funding 25,000 sats and mining fee 5,000 sats. These are NOT approved or
   active limits. Reconcile the approximately USD 5 goal with fresh price, service
   and discovery minimums, dust limits and both creation/redemption fees. Stop if
   uneconomic; never increase a limit silently. Enforce the approved final limits
   at preparation and submission in the separately reviewed activation change.
7. Review and authorize that bounded activation change separately. It must reconcile
   the compile-time profile, the additional hosted transaction stop, fee freshness,
   value limits and truthful Mainnet instructions. Merely changing `enabled` in the
   review candidate is intentionally insufficient. Rerun affected cross-network,
   financial, exact-signature, expiry, recovery and broadcast-negative checks.
8. Reconcile deployment allowlist, SRI/CSP and generated artifacts for the exact
   approved commit; preserve password protection and the root-controlled rollback
   release. Independently approve the deployment through the existing protected
   production environment. No GitHub-held credential or automation may bypass that
   owner approval. Then authorize actual pilot funding/broadcast explicitly.

## Unfunded backup check — separate owner-assisted exercise

Do not supply any words to ChatGPT, Codex, the hosted website, a connected terminal
or the disposable qualification runner. The runner generates disposable words and
is not an actual-wallet recovery entry point.

1. Keep the new wallet unfunded. Record only its public fingerprint, Mainnet account
   origin and designated `/0/0` receiving address from Jade.
2. On a trusted offline signing computer, use a separately reviewed Mainnet-profile build of the existing standalone
   independent recovery tool and its verified dependency/package checksums. The
   current retained kit is Regtest-pinned and must not be represented as already
   qualified for this actual Mainnet-wallet check. Verify
   the offline environment before privately entering the 12 words through the
   tool's protected input. Do not add a BIP39 passphrase or use command-line arguments,
   shell history, screenshots or logs for secrets. Follow `INDEPENDENT_RECOVERY.md` and `independent-recovery/README.md`.
   The existing protected-input command is `offline-cli.mjs account NEW_PUBLIC_FILE`;
   do not run its signing command for this unfunded check.
3. Derive the Mainnet account public data and `/0/0` address locally. Compare the
   entire address, origin and fingerprint with the Jade public export. Any mismatch
   is a stop. This checks backup/account reproducibility without funds or a broadcast;
   absence of gifts in a new wallet is expected and is not a failed recovery test.
4. Exit the tool and destroy temporary secret-bearing working material under the
   established offline procedure; retain only a sanitized pass/fail receipt. Software
   deletion does not promise forensic erasure. If the offline environment cannot be
   trusted, do not type the actual words there; use a separately reviewed hardware
   restore/check alternative before funding.

## Customer UX and failure behavior

Public-account intake supports complete PNG QR images and bounded TXT public frames.
A screenshot of one frame of an animated export may be incomplete; use the computer
camera instead. SVGs, seed QRs and private-key inputs are not supported. File parsing
is local and does not upload images to a service.

Funding uses a BIP21 URI with an exact eight-decimal BTC amount. The required amount
is an estimate until exact transaction review; fees can change before preparation.
The default Regtest fallback remains explicit; Mainnet requires fresh fee evidence.
Public UTXO hints do not establish spendable funding: original raw-transaction,
script/value, outspend, confirmation, genesis and stable-tip checks still run.
Insufficient confirmed funding remains a waiting state. A manual immediate refresh
joins an existing check rather than creating concurrent polling or a new transaction.

Automatic funding starts immediately, then checks about every 30 seconds, bounded
by ten minutes/250 requests and a 120-second operation timeout. Existing cancellation,
visibility pause and revision/provider/wallet binding remain. Transport checks retain
their shorter per-request limits. Three consecutive errors pause monitoring; delays
are 5/15/30 seconds or a longer Retry-After, within the total budget. No background
operation renews signing consent, changes a frozen fee or broadcasts a transaction.

Signing remains explicit, exact-transaction bound and valid for five minutes. A
retained exact signed response can be verified after explicit SAME-transaction
renewal without signing again. Broadcast requires separate explicit permission.
Gift selection and claim-all remain confined to a single actual creator transaction.

The print document contains only public gift data and optional benefactor branding,
not secret words, PSBTs or debugging state. Its date is explicitly the gift-summary
creation date in UTC, not an independently established blockchain timestamp. Its
observation status must not be mistaken for proof of private delivery. Short schedules
are intended to fit one printed page; long schedules may span pages. Beneficiary pages
retain standard bc1q21 branding; emergency recovery has no branding dependency.

## Disable and recovery

Before activation the source pin and hosted transaction stop prohibit Mainnet use.
After any future activation, pause further approvals and use the existing protected
rollback to the known Regtest-only release under owner authorization. Verify effective
access and transaction disablement. Rollback cannot revoke an already signed Bitcoin
transaction or undo a broadcast; independently reconcile its exact TXID before any
retry. Previously funded gifts and independent recovery must remain usable.

No new infrastructure, remote configuration endpoint, persistent customer store or
additional owner deployment approvals are introduced by this preparation.
