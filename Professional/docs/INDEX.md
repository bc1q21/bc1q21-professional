# Documentation index

Current authority is the [production and acceptance record](CURRENT_PRODUCTION_AND_ACCEPTANCE.md),
as of December 14, 2026. This index changes no application or deployment behavior.
Files remain at their original paths; historical reports are retained rather than moved.

## Current operational references

- [Repository introduction](../../README.md) and [application guide](../README.md).
- [Security, privacy, licensing and trust limits](../PUBLIC_SOURCE_STATUS.md).
- [Test runner, isolated profiles and qualification limits](../PUBLIC_SOURCE_TESTING.md).
- [Standalone public-account browser recovery](../INDEPENDENT_RECOVERY.md).
- [Emergency offline/online terminal recovery](../independent-recovery/README.md).
- [Lifecycle directory roles](../lifecycle/README.md): reusable engines versus legacy coordinators.
- [Deployment policy](../../infrastructure/deployment/professional-static-allowlist.json),
  [deployer](../../infrastructure/deployment/bc1q21-professional-deploy) and
  [restricted entry point](../../infrastructure/deployment/professional-ssh-entry).
  These are source references, not permission to run production commands.
- [License scope](../../LICENSING.md), [rights provenance](../../RIGHTS_PROVENANCE.md),
  [asset permissions](../../ASSET_LICENSE.md), [branding](../../BRANDING_POLICY.md),
  [third-party notices](../../THIRD_PARTY_NOTICES.md), [LICENSE](../../LICENSE) and [NOTICE](../../NOTICE).

## Engineering history and baseline-specific qualification

Read each report's date, profile and tested revision before applying its conclusions.
Pending language in a historical gate does not override later accepted evidence.
Conversely, a later successful pilot does not prove every old optional test or device.

- [Initial public-source migration candidate](../../PUBLIC_SOURCE_CANDIDATE.md) and
  [original Regtest acceptance/public-fixture summary](../PUBLIC_ACCEPTANCE_SUMMARY.md).
- [Mainnet preparation/activation record](../PRIVATE_MAINNET_BETA_READINESS.md): historical
  activation, kit and rollback instructions; use current deployment authority instead.
- [M1 network separation](../M1_NETWORK_SEPARATION.md),
  [M2 service/pricing](../M2_BITCOIN_SERVICES_AND_PRICING.md),
  [M3 wallet architecture](../M3_SINGLE_GIFT_WALLET.md), [M4 qualification](../M4_QUALIFICATION.md).
- [Air-gap hardening record](../AIRGAP_SECURITY_HARDENING.md),
  [broadcast reconciliation](../BROADCAST_RECONCILIATION.md),
  [discovery-output assessment](../DISCOVERY_OUTPUT_ASSESSMENT.md),
  [durable replay requirements](../DURABLE_REPLAY_SECURITY_REQUIREMENTS.md).
- [Architecture boundary](../ARCHITECTURE-BOUNDARY.md),
  [engineering handover](../ENGINEERING_HANDOVER.md) and
  [Regtest setup](../REGTEST_CONFIGURATION.md): historical/engineering context,
  not authority to activate legacy server routes or change production.
- [Third-party wordlist provenance](../independent-recovery/WORDLIST_NOTICE.md).

Other dated handoffs, decision gates and qualification reports in Professional retain
their historical scope. They are not deleted, silently promoted to current instructions
or comprehensive current acceptance checklists. Unchanged legacy relative references may
refer to the original combined repository; consult this index for current entry points.

## Evidence handling

Private hardware captures, owner wallet exports, signed transactions, credentials and
raw recovery material do not belong in public documentation. Retained evidence packages
and housekeeping/acceptance registers are maintained separately. Public summaries identify
evidence type and limitations without distributing private records. No history sanitation,
backup migration, branch deletion, new public release or public-access authorization is
performed by this documentation candidate.
