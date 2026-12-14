# bc1q21 Professional

bc1q21 Professional is a Bitcoin-native, Layer-1, non-custodial gifting application.
A creator funds a dedicated gift wallet's scheduled Bitcoin outputs; a beneficiary
redeems eligible releases after Bitcoin's time-lock conditions are met. Planning,
transaction construction, public-account validation and signature verification run
on the customer's device. Bitcoin consensus enforces the scripts; bc1q21 does not
hold the recovery words or signing keys.

## Current operating status

As of December 14, 2026, the approved production application operates on **Bitcoin
Mainnet**, behind existing password protection. Owner-operated creator and beneficiary
acceptance is recorded; this is **not a public-launch announcement**. Public launch,
branding and access changes remain separately controlled. See the authoritative
[production and acceptance record](Professional/docs/CURRENT_PRODUCTION_AND_ACCEPTANCE.md).

- [Creator guide and entry points](Professional/README.md): create a plan, connect
  the dedicated gift public account, review/fund, sign offline and complete handoff.
- [Beneficiary entry](Professional/recipient-gift-specific-prototype.html): verify
  the gift, connect its public account, select eligible releases and review redemption.
- Jade Plus air-gapped QR signing has owner-reported physical acceptance in the
  tested workflows. No blanket compatibility claim is made for other hardware,
  firmware, browsers, camera devices or arbitrary wallets. Keep the dedicated wallet's
  12 recovery words offline; never enter them in the browser or send them to support.
- Exact transaction consent, signature checks and fresh financial verification remain
  mandatory. A submission attempt alone is not proof of payment; uncertain outcomes
  require observation and reconciliation, never blind resubmission.

## Documentation and recovery

The [documentation index](Professional/docs/INDEX.md) distinguishes current guides
from engineering history and baseline-specific qualification reports.

- [Security, privacy and trust boundaries](Professional/PUBLIC_SOURCE_STATUS.md).
- [Standalone browser recovery](Professional/INDEPENDENT_RECOVERY.md): retained source
  and Python loopback viewer; public accounts only, hardware signing stays offline.
- [Manufacturer-independent emergency recovery](Professional/independent-recovery/README.md):
  separate physically offline secret-handling terminal and online public-data terminal.
- [Development and testing](Professional/PUBLIC_SOURCE_TESTING.md): locked dependencies,
  explicit profile isolation and retained test limitations. Regtest is an isolated
  development network, not a production profile selected through a URL or browser storage.
- [Deployment and rollback authority](Professional/docs/CURRENT_PRODUCTION_AND_ACCEPTANCE.md):
  protected owner approval, exact release/inventory verification and previous-release retention.

## Repository map

| Path | Role |
| --- | --- |
| `Professional/` | Browser application, transaction engines, tests and engineering records |
| `Professional/browser-integration/` | Locked build dependencies, committed bundles and discovery worker |
| `Professional/independent-recovery/` | Offline/online emergency recovery tools and protocol reference |
| `Professional/lifecycle/` | Reusable engines plus explicitly identified legacy operator infrastructure |
| `infrastructure/deployment/` | Reviewed deployment policy, restricted entry point, deployer and tests |

The complete source tree is not the hosted site. The approved static policy maps
48 source files to 55 deployed copies; legacy coordinator routes and emergency
seed-handling tools are not hosted customer endpoints.

## Qualifications and rights

The browser relies on the selected independent Bitcoin service's chain observations;
local checks are not full-node proof-of-work verification. Providers can observe public
address/transaction queries and network metadata. Recovery discovery is bounded and
requires suitable historical indexing. JavaScript/OS memory cannot promise forensic
erasure. Preserve source, verified dependencies, notices and recovery instructions;
do not assume future downloads or provider availability.

The standalone integration repair has synthetic browser/HTTP qualification, not fresh
live-provider/CORS or physical Jade acceptance through that launcher. Its local worker
has a pre-existing independent HTTP-CSP limitation retained for separate security review.
See the current record for evidence distinctions and remaining qualifications.

See [license scope](LICENSING.md), [LICENSE](LICENSE), [NOTICE](NOTICE),
[third-party notices](THIRD_PARTY_NOTICES.md), [asset permissions](ASSET_LICENSE.md),
[branding policy](BRANDING_POLICY.md) and [rights provenance](RIGHTS_PROVENANCE.md).
No external audit, absolute security, unrestricted asset rights or regulatory approval
is claimed by this README.
