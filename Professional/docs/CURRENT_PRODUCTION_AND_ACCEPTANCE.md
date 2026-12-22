# Current production and acceptance authority

Current snapshot: December 22, 2026, after PR #52 deployment. The application is public
on Bitcoin Mainnet; the earlier password-protected beta is no longer the current access
model. Subsequent changes require explicit authorization; this is not a live detector.

| Item | Last verified production identity |
| --- | --- |
| Main/production commit | `611359bc9b1ca289aa5c083412581a35e170d0ca` |
| Protected deployment run | [51119998740](https://github.com/bc1q21/bc1q21-professional/actions/runs/51119998740) |

Production deployment requires passing the GitHub checks, owner approval of the
protected environment, and a separate, exact-release, one-use VPS authorization.
The following historical acceptance records retain their original tested scope; they
do not describe the current access model or current artifact hashes.

## Historical PR #44 baseline (December 14, 2026)

| Item | Approved identity |
| --- | --- |
| Main/production commit | `1a96a03f7ecb87cbf255cad211b543e35682ddc5` |
| Tree | `1b13f5d0a6ec3a58cfeab54b8783383f353d2af3` |
| Repository inventory | 688 tracked paths |
| Protected deployment run | [49404302945](https://github.com/bc1q21/bc1q21-professional/actions/runs/49404302945) |
| Deployment record | `8550189400` |
| Production policy | 48 source files / 55 deployed copies |
| Policy SHA-256 | `c276b25fca619d6de9836d48098bebb8f4f49370158c148650d7015a02d6e072` |
| Canonical production inventory SHA-256 | `cd4d344f2ad6a882550fe4c3b39ef7417f92624f1a14f72ac93c873d9e464014` |

All hosted runtime bytes remain identical to PR #43. PR #44 changes the separate
standalone Python viewer and its tests/registration/integrity pin, not the hosted site.

## Acceptance and evidence distinctions

- Stage 1: owner-reported live acceptance of the fifth Mainnet gift's creator and
  beneficiary workflows; functional development/customer acceptance cycle closed.
  No additional transaction identifiers, confirmation counts or wallet details are inferred.
- PR #41: owner-reported physical Brave camera, Jade signing/signed-response scanning
  and live partial-redemption acceptance closed, separately from automated media tests.
- PR #42: beneficiary completion implementation, regression and direct production
  integrity closed; subsequent owner-reported fifth-gift beneficiary acceptance recorded.
- PR #43 C5-10: deployed/integrity verified. Personal hosted inspection of the enlarged
  creator Congratulations heading was deliberately deferred until after public launch;
  the owner accepted automated visual evidence as sufficient. This is non-blocking
  deferred inspection, **not a completed hosted visual test**.
- PR #44: bounded standalone integration repair closed after owner-supplied PASS on
  all eight direct server checkpoints. These covered exact release/ownership/ACLs,
  55 files/eight runtime pins/nine SRI/six CSS references, deployment-record bindings,
  protected prior PR #43 rollback, no pending transaction, both services, Retail
  preservation and Professional anonymous HTTP 401. GitHub independently reported
  success and separate owner approval; direct server results are owner evidence.
- PR #44 retained 24 distinct passing cases: seven Python, eleven existing isolated
  Regtest recovery/component cases and six actual-launcher Mainnet browser cases.
  Preliminary configuration, locator/readiness and asynchronous-event failures are
  preserved. Combined passing evidence is not one uninterrupted all-green run.
- Earlier actual-Core/CLTV and November 29 independent-recovery qualification remain
  accepted within their tested scope. Later targeted recovery-adapter verification
  supplements them; no new consensus lifecycle was repeated for the launcher repair.

At the time of PR #44, the application was password-protected and not yet publicly launched.

## Architecture and security qualifications

Current source selects Mainnet and enables the Mainnet transaction boundary. Browser/URL
parameters or storage do not authorize a profile change. Owner-determined amounts remain
subject to normal Bitcoin/fee/transaction validation, without artificial private-beta ceilings.
Jade Plus and the dedicated single-signature account are the tested normal signing path;
other wallets/firmware/platforms are not universally qualified. See [recovery protocol](../INDEPENDENT_RECOVERY.md).

Current browser consent binds exact transaction signing and subsequent submission, with
15-minute expiry, separate internal grants, exact signature verification and fresh
preflight. Cancellation/context changes invalidate obsolete work. A retained signed
response needs explicit same-claim renewal and verification; no uncertain submission is
blindly retried or silently moved to another provider. Terminal emergency recovery uses
separate offline SIGN and online APPROVE operations.

Recovery is bounded by supported accounts/scripts/date/search/history limits and service
indexing. Public gift links expose public gift schedule/script information to link holders;
they contain no recovery words. Browser code does not accept signing secrets. External
providers observe public requests/network metadata; local checks do not independently
prove chain work or honest unspentness/MTP. Ordinary deletion is not forensic erasure.
Historical USD information is display-only, qualified by available evidence, never new
spending authority. Unavailable information must not become invented zero balances.

Fresh live-provider/CORS availability and physical Jade use through the repaired standalone
launcher remain unqualified. Synthetic tests are not universal historical compatibility
or complete live Mainnet recovery qualification. The local worker's pre-existing absence
of independent HTTP CSP remains open for separate security assessment; it is not resolved
by hosted nginx worker-header evidence. No weakening or security architecture change was
made. Classic branch-protection details and detailed deployment-log downloads retain
HTTP403 access limitations. No external audit or risk-free operation is claimed.

## Deployment, rollback and operational authority

The production workflow triggers on main pushes or manual dispatch, uses a pinned SSH
action, and gates its credential-bearing deployment job on the production environment.
Accessible settings require owner review, prohibit administrator bypass and allow main
only. Classic branch-protection visibility is limited; configuration is not a substitute
for the accepted end-to-end deployment evidence.

The approved deployer derives exact source artifacts through an explicit static policy,
checks integrity and public health, records commit,
tree, policy, inventory and previous pointer, and retains the prior immutable release.
Pending deployment state blocks another activation. Failure restoration uses the recorded
previous release and verifies it; an unverified restoration requires owner intervention.
For historical PR #44, PR #43 was the retained rollback target. Do not substitute the old
Regtest rollback recipe from historical Mainnet preparation notes. Do not run rollback
commands from a generic document: identify the current record/previous target, verify it,
and obtain separate authorization. Rollback cannot revoke already loaded code or signed/
broadcast transactions; uncertain outcomes still require independent reconciliation.

Every eventual documentation-only main merge also triggers this existing workflow,
even if hosted bytes are identical. Separate owner approval remains necessary. No documentation change alone authorizes deployment.

## Remaining stages and deferred items

The owner-accepted C5-10 personal visual deferral and the standalone qualification/security
limitations above remain recorded. The older unresolved verifier bundle/workspace is
preserved, not investigated or silently resolved. The advertised Ubuntu upgrade remains
a deferred infrastructure assessment, with no upgrade authorization.

See [documentation index](INDEX.md) and [security boundaries](../PUBLIC_SOURCE_STATUS.md).
