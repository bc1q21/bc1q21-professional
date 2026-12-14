# Public source status and security boundaries

## Current authority — December 14, 2026

Use the [production/acceptance record](docs/CURRENT_PRODUCTION_AND_ACCEPTANCE.md)
for the current Mainnet baseline and the [index](docs/INDEX.md) for historical scope.
The current application is password-protected Mainnet, not Regtest-only. Owner-reported
live creator/beneficiary acceptance supplements the earlier Regtest evidence. Public
launch is a separate pending stage. No universal hardware or recovery guarantee follows.

Current creator/beneficiary consent covers the exact signing request and subsequent
submission, with separate internal signing/broadcast grants bound to that transaction,
wallet, network/provider context and 15-minute expiry. Fresh verification and exact
signature checks remain mandatory. Same-claim renewal is explicit; cancellation and
obsolete responses cannot extend authority. Uncertain broadcast outcomes require
reconciliation, not automatic retry. Terminal recovery retains its separate SIGN and
APPROVE actions; do not infer identical UI or consent architecture across tools.

## Source and acceptance scope

The independent repository began with 611 approved source files at root commit
`96f60c2211093e2216a43cbd415270699594bb1d`, tree
`e4745f572f59ff5caa4ddfc1ecc0e50cec9a7289`. The initial migration excluded
subsequent cosmetic changes. This document is a later documentation clarification,
not a replacement acceptance test or a claim that the file count never changes.

Recorded acceptance on November 16, 2026 covered the browser-local creator and
beneficiary lifecycle on isolated Windows Bitcoin Core Regtest, including physical
Jade Plus air-gapped QR signing, creator funding confirmation, a mature release
claim and its confirmation, with later releases remaining locked. Same-claim
signing authorization renewal was exercised without repeating the signature.
Private wallet exports, raw hardware captures and signed transaction artifacts
are not required public evidence and must not be added to this repository.

The November 16 evidence was limited to that tested Regtest workflow and did not
itself establish Mainnet qualification. Later Mainnet acceptance is recorded separately
in the current authority above. Neither record certifies all wallets, network conditions
or schedules. Public software fixtures must never receive real funds.

## Customer architecture and entry points

- Creator: [creator.html](creator.html).
- Beneficiary: [recipient-gift-specific-prototype.html](recipient-gift-specific-prototype.html).
- Transaction construction, financial checks, public wallet validation and
  signature verification run on the customer's device.
- Jade Plus remains air-gapped: animated QR and camera/file transfer, not USB,
  Bluetooth or network signing. Never enter seed words or private keys here.
- Current customer working state is temporary browser memory. Closing or reloading
  the application can lose progress; customers retain their own recovery materials.
  Browser/OS memory, caches and downloaded files are outside any promise of secure
  erasure. This application does not promise forensic removal of all traces.
- Gift packages are optional conveniences. Independent discovery uses the supported
  seed-reproducible public-account profile and bounded discovery addresses; public
  wallet information is exported independently without entering the seed here.
  Supported paths and search bounds are defined in
  [independent-recovery-profile.mjs](independent-recovery-profile.mjs).

The browser uses customer-selected independent Bitcoin information/submission
services, not a bc1q21 transaction coordinator or relay. Those services necessarily
receive requested addresses, transaction identifiers or submitted transaction bytes
and may observe network metadata. Local raw-transaction and script checks do not
make the browser a full node: confirmation, unspentness and maturity observations
still trust the selected service's chain information. Choose a trusted service or
an appropriately secured connection to a customer-controlled node.

## Legacy and testing boundaries

The [lifecycle guide](lifecycle/README.md) distinguishes reusable Bitcoin engines
from historical coordinator, SQLite, token and persistent artifact-store workflows.
Those workflows are not the production customer architecture. Legacy modules may
contain browser-storage or backend-service behavior; do not activate legacy routes
or deploy the entire source tree as the customer site. Use the approved static
runtime allowlist and correct entry points.

Public synthetic fixtures intentionally use predictable test keys and are not
proof of physical hardware acceptance. Never fund them. Approved disposable
Regtest public service configuration is not a mainnet service destination.
See [default and optional testing](PUBLIC_SOURCE_TESTING.md). Historical pending
statements are not instructions to repeat completed acceptance tests.

## Licensing

Software is provided under [Apache License 2.0](../LICENSE), with existing
[NOTICE](../NOTICE) and [third-party notices](../THIRD_PARTY_NOTICES.md).
[License scope](../LICENSING.md), [branding policy](../BRANDING_POLICY.md) and the
[unchanged-disclaimer redistribution policy](../ASSET_LICENSE.md) remain separate.
The disclaimer PDF is not granted unrestricted Apache modification rights.
[Rights provenance](../RIGHTS_PROVENANCE.md) records the owner's representation
and the limits of independently verified ownership evidence. This document does
not expand any license or claim that those legal uncertainties are resolved.

## Publication and deployment gates

Source publication, development access, software acceptance and deployment
permission are separate decisions. A source review or passing test is not live
website deployment approval. Historical checklist warnings describe their recorded
stage; use later verified findings to determine whether a particular issue was
resolved, rather than treating every historical warning as a current defect.

Development access, source review, merge and deployment remain separate decisions.
The existing production environment requires owner approval of the exact release;
merging to main triggers a workflow but does not itself grant deployment approval.
The approved deployer uses an explicit 48-source/55-copy policy, exact Git source and
runtime inventory checks, anonymous password challenges and authenticated health checks.
It retains a root-controlled previous release and transaction record for rollback.
See [current operational authority](docs/CURRENT_PRODUCTION_AND_ACCEPTANCE.md).
Classic branch-protection details are not accessible through the current integration;
do not infer their absence or enforceability from that limitation. No deployment gate
is changed by this document. Static hosting must not expose Bitcoin RPC, emergency
seed-handling tools or legacy operator adapters publicly.
