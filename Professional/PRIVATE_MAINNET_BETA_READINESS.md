# Owner-operated private Mainnet beta — activation candidate

> **Historical record — retained without rewriting its original claims.** The body
> below describes its original preparation/qualification stage, not current production
> status or current instructions. See [current authority](docs/CURRENT_PRODUCTION_AND_ACCEPTANCE.md).
> Historical pending gates do not independently reopen accepted work, and later owner
> acceptance does not make the historical evidence broader than it was.

The activation and Regtest rollback recipes below are baseline-specific history.
Do not execute them as today's runbook. Mainnet is already activated under owner-approved
protected deployment; the current rollback target is the exact prior approved Mainnet
release recorded by the deployer. Current normal browser consent has a 15-minute window,
not the historical five-minute/separate-click description below. Historical kit profile
statements are not descriptions of the current terminal tool. Beta terminology is retained
pending a separately authorized branding stage.


The owner has confirmed sole tester access to the existing password-protected
Professional site. Reuse that protection; no additional access-control system is
required absent evidence of a deficiency. This is owner-reported access/password
custody evidence. Existing accepted deployment health checks verify anonymous HTTP
401 and authenticated exact bytes for every allowlisted creator/beneficiary asset.
A fresh live check is a separate observation, not implied by this statement.

The owner determines test amounts. There are **no private-beta-specific principal,
funding or mining-fee ceilings**. Existing Bitcoin protocol, dust, amount, fee-rate,
fee-safety, exact-review and transaction-validation safeguards remain unchanged.

## Configuration and transaction boundary

`ACTIVE_NETWORK_PROFILE` selects Mainnet and `PRIVATE_MAINNET_BETA.enabled` is
true in this separately owner-authorized activation candidate. Neither setting is
deployed until the protected release is approved. Both are source-controlled; URL
parameters, browser storage, public imports and service-policy generation cannot
activate Mainnet. The activation changes set the Mainnet profile and hosted boundary
together and require rebuilt artifacts and targeted activation/integrity checks.
A source flag is not identity authentication; existing hosted password protection
and owner-only deployment approval remain mandatory.

The approved architecture is unchanged: a fresh 12-word gift wallet created offline
on Jade Plus, Single Sig / Native SegWit / account 0 / no additional BIP39 passphrase.
The personal wallet supplies funding without being imported. Mainnet origin is
`m/84'/0'/0'`, receiving `/0/0`, release keys `/1/0` onward and unrestricted beneficiary
payout `/0/1`. Independent emergency recovery has no manufacturer or branding dependency.
The already approved shared Mainnet service-fee address and source provenance remain
unchanged; owner-reported destination approval is not hardware ownership proof.

Blockstream Esplora is preferred; mempool.space is an explicitly selected alternative.
No silent provider migration or broadcast retry. Mainnet fee estimates must be fresh,
network/provider-bound and validated. A current estimate is required before offering
an amount-bearing Mainnet payment QR and is refreshed during bounded monitoring
before preparation. A service/fee failure withholds the payment QR but retains the
truthful device-address acknowledgement, allowing an ordinary retry without another
hardware check. Exact prepared/signed transactions are never automatically repriced.

## Owner-operated live qualification

The owner reported PASS from the authenticated hosted beneficiary page at
2026-12-01T15:06:25.012Z. This is owner-operated live endpoint/CORS evidence,
not an independently executed cloud observation or Mainnet transaction qualification.

- Preferred provider: Blockstream Esplora; network: Mainnet.
- Height: 978345; median time past: 1796134765.
- Six-block estimate: 0.13 sat/vB; twelve-block estimate: 0.124 sat/vB.
- Coinbase BTC/USD: 60792.67; pricing fresh; price error null.
- No customer wallet used, no broadcast and no Mainnet activation.

The read-only check validated genesis, tip/MTP, raw transaction identity,
confirmation/outspend interfaces and public synthetic-address UTXO/history endpoints.
It establishes successful observations at that time, not provider guarantees, sustained
rate-limit qualification, or successful real transaction submission. The alternative
provider remains separately selectable and requires qualification before use.

Existing fee normalization accepts positive fractional provider estimates, rounds up
to integer sat/vB and retains the established normal-rate minimum of 2 sat/vB.
These observations normalize to normal 2 and low-priority 1 sat/vB; the normal
creator/beneficiary transaction path uses 2 sat/vB. They are not zero-fee estimates.
Exact prepared/signed fees remain frozen. No financial policy was changed.

## Evidence still needed

- Read-only checks cannot prove successful real transaction submission; that is an
  explicitly authorized pilot acceptance item. Actual provider quotas and future
  availability are not established by this observation; bounded failure handling
  remains in place.
- Mainnet Jade account/address and unfunded backup check below.
- Owner review/merge of the activation candidate, protected production deployment,
  and actual funding/broadcast. Preparation approval is not deployment or spend consent.

No additional manual Regtest lifecycle is needed solely for these presentation and
preparation changes. Existing actual-Core and physical Regtest evidence remains accepted.

## Minimal owner hardware and unfunded backup check

Do not give words, keys, xpubs or credentials to chat. Keep the wallet unfunded.

1. On Jade Plus select Bitcoin Mainnet, Single Sig, Native SegWit, account 0, for the
   fresh dedicated gift wallet. Use its original 12 words with no additional passphrase.
   Scan/import only the public account export in the approved Mainnet candidate.
2. Confirm the full public fingerprint and `m/84'/0'/0'` account origin. Use Jade's
   **Scan QR** to verify the app's `/0/0` receiving address; compare the entire `bc1q`
   address and the derivation. A `tb1` or `bcrt1` representation is not an acceptable
   Mainnet match. Check the acknowledgement only after Jade confirms the exact address.
3. Before funding, reproduce the still-unfunded dedicated wallet from its written
   12 words using Jade's documented recovery flow in an appropriate unfunded/new-wallet
   session. Do not erase/reset an existing funded wallet. Compare the root fingerprint,
   account origin and complete `/0/0` Mainnet address with steps 1–2. One successful
   backup reproduction is sufficient; do not repeat the complete Regtest lifecycle.
   This checks the actual backup, not a new manufacturer-independent qualification.
4. The existing verified standalone offline recovery tool is an optional independent
   alternative if a trusted physically offline computer and tools are already ready.
   Its protected `offline-cli.mjs account NEW_PUBLIC_FILE` command is documented in
   `independent-recovery/README.md`. Never pass words through arguments, environment
   variables, a browser, logging, screenshots or a connected session. Do not run its
   signing command for this unfunded check. Compare the derived `m/84'/0'/0'` account
   xpub/fingerprint privately with Jade. The current Regtest-pinned kit exports this
   historical coin-type-0 account: its public account bytes are identical to Mainnet
   derivation from the same words, but its Regtest envelope is NOT Mainnet authority
   and must not be relabelled. Use the public-only address procedure in the report
   to compare Mainnet `/0/0` without exposing or re-entering any words.
5. Any account/address mismatch is a stop before funding. If software was used, exit
   and follow the existing offline secret-material cleanup procedure; never reconnect
   a seed-handling OS/session or promise forensic erasure from ordinary deletion.
   Retain only a sanitized PASS/FAIL receipt. If neither safe hardware restoration nor
   a trusted offline tool is available, stop before funding rather than expose words.

This reproduces the actual backup/account without a transaction or repetition of the
complete Regtest lifecycle. Prior manufacturer-independent actual-Core qualification
continues to establish the independent recovery mechanism; live Mainnet redemption is
still qualified by the controlled pilot, not by an empty-wallet lookup.

## Activation, disablement and rollback

Review the exact qualified source, policy provenance, SRI/CSP and generated artifacts.
Keep normal protected PR and owner-only production-environment approval. Verify
password protection and exact active release following the separately approved deployment.
No new credentials, services, proxy or remote configuration endpoint are needed.

A stop procedure is: pause deployment approvals, close beta tabs, retain exact signed
receipts and use the existing owner-protected rollback to the known Regtest-only release.
Verify new loads are Regtest-only and password protection remains. Static rollback
cannot revoke already loaded code or an already signed/broadcast Bitcoin transaction;
independently reconcile its TXID before retrying. Existing funded gifts and independent
recovery must remain usable.

## Customer experience and privacy

Public-account camera and bounded PNG/TXT intake are local and public-only. Device
address acknowledgement is explicitly user-reported, not cryptographic possession proof.
Normal signing remains air-gapped with exact transaction review, a five-minute grant,
explicit SAME renewal and separate broadcast consent. Signed responses retained in RAM
can be reverified after renewal without signing again. Automatic operations do not
select additional funds, silently switch providers or resubmit an uncertain transaction.

Funding monitoring remains about 30 seconds, ten minutes/250 requests, with a
120-second operation budget and existing shorter per-request limits. Provider/wallet/
revision changes cancel obsolete work; visibility pause and bounded retry remain.
Beneficiary claim-all is explicit and confined to one gift; individual selection remains.

Print summaries contain public gift data and optional benefactor branding only. The
UTC date is summary creation, not a claimed block timestamp. Short schedules may fit
one printed page; long schedules may span pages. Beneficiaries use standard bc1q21
branding. Payout-address reuse remains a deferred privacy consideration; no external
receiving-address requirement has been introduced.

## Activation regression profile

`mainnet-activation.test.mjs` checks the actual native source and rebuilt committed
artifacts. The existing Mainnet workflow qualification and browser tests exercise
synthetic funds and intercepted providers only; their old profile substitutions are
no-ops with this Mainnet source. Historical default tests remain Regtest-specific;
their accepted pre-activation results are retained rather than weakening assertions
to accept a different network. No physical Bitcoin lifecycle is repeated.
