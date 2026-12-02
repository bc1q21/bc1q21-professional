# Beneficiary-owned discovery output: assessment

## Current behavior

A normal Professional creator transaction includes a 546-satoshi native SegWit
P2WPKH output to a key derived from the dedicated gift wallet. This is **not a
service fee** and does not transfer custody to bc1q21. With discovery index 1, the
public BIP84 account derives it at `/0/3`; supported indices 1–20 use `/0/3..22`.
The normal funding key is `/0/0`, claim/change destination `/0/1`, and CLTV release
keys `/1/0..23`. The beneficiary controls the locator with the gift wallet's same
12 words. Its ordinary-wallet balance is distinct from the time-locked principal.
Spending a locator does not destroy discovery when spent-inclusive history is used.

`independent-recovery-profile.mjs` defines/validates the profile, derives the key and
binds its amount/script to the exact creator intent. `lifecycle/public-model.mjs`
and `funded-distribution-intent.mjs` include it in fee/funding arithmetic and signed
output checks. `beneficiary-browser-engine.mjs::discoverBeneficiary()` normally
queries locator address histories, fetches exact creator transaction bytes and
matches the opaque P2SH CLTV outputs locally. A public account alone cannot read a
P2SH redeem script from the chain; the documented date/key profile reconstructs it.
The marker provides a standard, readily indexed address to locate those candidate
transactions. It was introduced for public-only/seed-only discovery, including the
historical separate creator/beneficiary wallet model, rather than for fee collection.

## Is it fundamentally necessary?

**No: Bitcoin, CLTV and twelve-word recovery do not intrinsically require this
extra output under the approved dedicated single-gift-wallet architecture.** The
same creator transaction spends the known `/0/0` funding key; a complete,
spent-inclusive address-history index can locate it through that key instead.

This is more than a proposed algorithm: the existing emergency recovery
`online.mjs::discoverAccounts()` calls `discoverBeneficiary(...,
includeFundingHistory:true)`, and `emergency-recovery.test.mjs` covers seed-only
markerless historical same-wallet recovery with synthetic chain evidence. The
independent public-chain-candidate reference is another route. These are bounded
profile implementations, not a claim of arbitrary-wallet scanning or live Mainnet
qualification. Current hosted discovery defaults to locator histories and does
not enable the funding-history path. Merely deleting the output would break that
normal path and exact-intent/protocol validation.

Twelve words remain the sole secret, but supported public derivation/protocol rules
and complete historical public chain/index data are also needed. An ordinary
BIP39/BIP84 wallet can show ordinary outputs; it is not thereby qualified to
reconstruct and redeem Professional's P2SH CLTV gifts. Neither a manufacturer nor
an account-export file, original transaction identifier, printed card, bc1q21
service or another secret is a cryptographic prerequisite for supported emergency
recovery. Historical separate-wallet markerless gifts cannot reliably be found
from the beneficiary's unrelated funding history: they need public candidate data.
That limitation does not change the approved dedicated-wallet architecture.

## Retail comparison (read-only)

Retail `Frontend/TransactionManager.js::buildAndSignDistribution()` supports a
zero-value encrypted OP_RETURN; its recipient `gift-h08.js` searches gift/funding
history and decrypts schedule information using its recovery model. It does not
use Professional's extra beneficiary-owned locator output. Its own twelve-word,
software-signing and encrypted metadata/discovery design differs from the public-
account/air-gapped Professional profile. No Retail source is changed or imported
into runtime by this assessment. Retail's absence of this particular output is
not proof that removing it from the current Professional protocol is compatible.

## Cost, privacy and recommendation

The output reserves 546 sats for the beneficiary rather than principal or service;
it adds approximately 31 vbytes to the creator transaction and may be uneconomical
to spend alone. It is not burned. Removing it from future gifts could reduce
funding by 546 sats plus the applicable mining cost. Service-fee calculations need
not change. A unique small output can fingerprint a transaction; querying locator
versus funding histories reveals different addresses to the chosen provider, but
the transaction itself links its inputs/outputs. Neither method provides anonymity.
No private words or keys are needed by an online discovery index.

**Recommendation: pursue removal for NEW dedicated-wallet gifts as a separate,
bounded protocol change after owner approval and qualification of the hosted
funding-history path. Retain the current output in this package and all existing
gifts.** Do not spend, replace or reinterpret an existing locator.

A removal change must qualify: complete confirmed/spent-inclusive history and
pagination/error coverage; exact candidate matching; old locator and markerless
same-wallet compatibility; historical separate-wallet limitations; both online
and manufacturer-independent recovery tools; versioned optional/absent output
validation; fee estimates and exact signed bytes; no change to already signed
transactions; and explicit incomplete-inventory errors rather than silent zero.
A new Mainnet gift is not needed for this investigation and none was created.

## Follow-up: amount, dust policy and wallet accounting

The implemented recovery profile fixes the locator at exactly 546 sats. The
creator fee/funding model and validation bind that value; hosted discovery also
filters for a locator of at least 546. This is an application/profile invariant,
not a Bitcoin consensus requirement. The same application uses a conservative
546-sat minimum in change/payout calculations. The surviving source establishes
these constants; it does not independently establish the original author's
historical reasoning beyond the conservative policy.

Bitcoin Core v31.1 `src/policy/policy.cpp::GetDustThreshold()` documents 546 sats
for a typical legacy P2PKH output and **294 sats for native SegWit P2WPKH** at the
default 3000 sat/kvB dust relay fee. The current locator is P2WPKH, so 546 is not
its minimum default dust threshold. Dust is configurable relay/mining policy,
not consensus; this read-only source finding is not an executed relay-acceptance
experiment or verification of any live node's settings. A smaller standard output
might be relay-compatible under that default but would currently break this
application's exact profile and discovery checks. Do not simply change the amount.

Source: https://github.com/bitcoin/bitcoin/blob/v31.1/src/policy/policy.cpp

Reducing the output amount alone does not reduce its fixed serialized output size
or creator mining weight. Removing it from future gifts would save approximately
31 output vbytes plus releasing the reserved 546 sats. Spending it independently
adds an ordinary wallet transaction fee and can be uneconomical alone. It may be
combined with ordinary wallet funds by appropriate wallet software, but this
application does not automatically consolidate it or add it to CLTV claims.

It is an unrestricted receiving-branch `/0/(index+2)` output; for index1 the path
is `/0/3`. The gift wallet's same recovery words control it, separately from the
CLTV `/1/0..23` principal, service fee, mining fee and `/0/1` redemption destination.
Its value appears in ordinary wallet balance and is excluded from the app's
remaining time-locked gift principal. Previous redemption payouts/change are also
ordinary wallet funds, so a fully claimed gift can correctly show zero while
that wallet still holds Bitcoin.

Spending the locator before redemption does not destroy the original creator
transaction in a complete spent-inclusive address history. Current discovery
queries historical transactions, not only UTXOs; it can still locate the creator
output. A future UTXO-only scanner would not be equivalent. History completeness,
provider pruning/pagination/failure and historical separate-wallet limitations
must remain explicit. The locator can fingerprint/link a small transaction and
adds a UTXO; funding-history discovery is an already implemented emergency
alternative for the dedicated-wallet architecture. Both disclose public queries
to the selected provider; neither supplies anonymity.

Recommendation remains a separately approved, versioned removal investigation for
NEW dedicated-wallet gifts with complete history and compatibility qualification.
Current, existing and future gifts created by this package retain exactly the
same locator/profile. No removal, reduction, consolidation or spending occurs.
