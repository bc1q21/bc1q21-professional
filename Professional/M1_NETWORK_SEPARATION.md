# M1 network separation — qualification scope

The network profiles in `network-profiles.mjs` define Regtest and Bitcoin Mainnet
identity and supported BIP84 account origins. The application remains **pinned to
Regtest**. There is no URL, environment, browser-storage or customer-facing network
switch. Mainnet metadata is not authorization to construct, sign or broadcast a
Mainnet transaction. Mainnet end-to-end operation remains a later qualification gate.

The disposable service destination stays explicitly Regtest-only and is never
relabelled by the active profile. Regtest retains the accepted coin-type-0 and
coin-type-1 account-zero origins; Mainnet profile validation permits coin type 0
account zero. An xpub/public key or raw transaction does not by itself prove a
network: network/genesis envelopes and independently selected chain observations
remain essential. Address-prefix changes are not sufficient isolation.

## Boundaries

Wallet and service policies, identity challenges, Jade requests, unsigned/signed
creator adapters, recovery envelopes, recovered claims, discovery worker messages,
funding observations and submission state reject conflicting network identity.
Browser bundles and native modules compare engine profile values rather than
object references across separate JavaScript realms.

New recovered-claim envelopes carry network and genesis, so existing exact-claim
commitments also bind them. Old networkless Regtest claim/public-outpoint inputs
are supported only through explicitly named legacy-Regtest paths. They are not
converted into Mainnet claims. Existing network-only intent/unsigned schemas remain
compatible; any supplied genesis must agree. Existing recovery v1/v2 formats and
transaction/script bytes are retained. No secret material or private acceptance
records belong in this source tree.

## Regression and delivery

`network-profiles.test.mjs` is part of the default synthetic test profile. It checks
both profile identities, cross-network rejection even with recomputed commitments,
legacy recovery compatibility, no POST on wrong genesis, and rebuilt browser/worker
behavior. A predictable public synthetic fixture was compared against the accepted
92d5ad2 browser bundle; its snapshot hashes are retained in the test without needing
Git history at test execution time. Never fund synthetic fixture keys.

The active source modules require one additional static runtime file,
`Professional/network-profiles.mjs`. The candidate allowlist includes that exact
path. No installed server policy or live release has been changed; future activation
requires separately approved packaging, policy compatibility and owner deployment
approval. Browser bundles and their provenance/integrity hashes must stay matched.

## Deferred, not implemented in M1

- M2: replace the fixed development BTC/USD price with accurate pricing and qualify
  independent service/fee estimation, including beneficiary claim fees.
- M3: investigate secure alternatives to mandatory beneficiary pre-funding; do not
  weaken current cryptographic possession or no-broadcast controls.
- M3/M4: separately verify a Mainnet service destination and complete network-aware
  Mainnet transaction, recovery and signing qualification.
- M5: address already recorded misleading interface states and usability issues.
- M8: agree the exact pilot spending budget, including fees and whether the USD
  target is principal or total cost, before any real-Bitcoin authorization.

Keep the browser-local, noncustodial architecture, air-gapped QR signing and explicit
transaction/renewal/broadcast approvals. No Bitcoin operations are part of M1 tests.

## Final review corrections

The exposed service transport accepts read-only requests only. Its private POST
operation is reachable only through the guarded submission path, after chain
observation, explicit revalidation and a fresh genesis check. Unknown transport
options are rejected rather than forwarded.

Both manifest-based claim preparation and finalization reject conflicting
network/genesis context before transaction or signature processing. Historical
Regtest envelopes retain their existing unsigned transaction bytes. Genesis
validation can be omitted only for explicitly identified legacy Regtest records;
Mainnet profile validation always requires its exact genesis, even when a caller
requests the legacy exception. These controls introduce no additional UI actions.
