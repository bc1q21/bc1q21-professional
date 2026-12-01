# Exact signed-transaction submission reconciliation

## Established defect and scope

The production Send control calls the shared native `browser-transaction-network.mjs`
module. Before any POST it checks the selected service's genesis, tip and existing
transaction observation. Esplora can respond `200 {"confirmed":false}` for an
unknown transaction, while `/tx/{txid}/hex` returns 404. The former code treated
that raw lookup as mandatory and aborted before POST. A synthetic signed Mainnet
reproduction produced five GET requests and zero POST requests. Older fixtures
modeled unknown status as 404 and missed this contract.

Public implementation evidence: Blockstream/electrs revision
`0cace1bb1d2ffe6fda741dadf5dc143ef3a12e18`, `src/rest.rs`,
`src/new_index/query.rs` and `src/util/transaction.rs`. This is source-level
contract evidence, not proof of the exact software running at a public endpoint.
The original live action was not captured. Its precise execution and whether any
original POST was attempted remain unverified. A later observation alone cannot
resolve that history.

## Bounded repair

* Unconfirmed status plus raw-hex 404 means **not observed**, not confirmed
  acceptance and not a fatal preflight error. Confirmed status without bytes,
  changed chain evidence or differing raw bytes still fails closed.
* A normal Send still requires separate broadcast consent, exact signature and
  intent verification, matching network/genesis and fresh confirmed/unspent input
  verification. It posts the existing finalized raw hex as `text/plain` to the
  selected service's `/tx`. TXID is the non-witness transaction identifier.
* Submission phase is kept separately from observation. Preflight failure leaves
  the signed transaction available for a later explicit Send. Once dispatch might
  have occurred, the outcome remains accepted, explicitly rejected (400/422), or
  uncertain even if later indexing is absent/unavailable. Only independently
  checked matching bytes and chain evidence establish mempool/confirmation state.
* There is no automatic resend or provider fallback. An explicit same-transaction
  retry first observes the original TXID, requires new consent and fresh exact
  input checks, and retains immutable in-memory raw/TXID/provider binding. Parallel
  submission using the same state is rejected. Missing trusted retry binding
  fails closed; a page reload does not create retry authority.
* Both creator and beneficiary use the shared corrected transport and retain
  signed receipts. No fee, script, derivation, signing expiry, network activation,
  deployment control or unrelated interface change is included.

Provider diagnostic text is bounded and sanitized. Observation is an API
consistency check, not independent Bitcoin consensus validation. A POST exception
cannot prove that a provider did not receive the transaction. A missing transaction
at one provider cannot prove global absence or that an input will stay unspent.

## Existing signed gift: recovery boundaries

Do not refresh or close the creator's top-level tab. Keep both saved files privately.
Deployment does not replace scripts already loaded in an open document. The final
stage and all transaction data remain in RAM only; a top-level navigation clears
that RAM. Tests cover reloading **only the final-stage iframe**, preserving the
exact signed public state and receiving-address acknowledgement without signing
again. This is usable only after an approved repaired deployment and inspection
of the retained state. It is not permission to clear `attempted`, change a TXID,
forge approval or import unvalidated state.

Before any recovery submission, check the saved signed export and optional public
recovery record against the independently known funding address/TXID and intended
schedule/amounts. The following Node tools are **read-only**, local, not deployed
website dependencies, and accept no recovery words/private keys:

```
node --experimental-loader=./Professional/recovery-proof/dependency-loader.mjs \
  Professional/check-saved-creator.mjs SIGNED.json RECOVERY.json \
  EXPECTED_FUNDING_ADDRESS EXPECTED_FUNDING_TXID
```

Supply `https://blockstream.info/api` as the final argument only when explicitly
choosing that provider for public TXID/input GET checks. This discloses public
transaction identifiers/IP to that provider. Existing approved project Node
dependencies must be available; no installation or live owner-file verification
was performed by this repair. The exported signed PSBT and final raw bytes are
verified against a reconstructed unsigned intent, dedicated account, current
approved service policy, CLTV release scripts, discovery, change and exact fee.
The public record's self-digest is a corruption check, not proof of prior approval;
compare its displayed schedule and amounts with the owner's independent record.
The tool does not recreate broadcast consent or signing authority. A live result
is time-specific; fresh checks are still required immediately before submission.

If already observed with exact bytes, monitor that TXID instead of sending again.
If not observed and the original confirmed inputs remain unspent, the exact
signed transaction may remain usable without new funding, wallet or signature.
Provider policy may still reject an old fee; do not silently reprice/replace it.
If files/state are missing, conflict, have altered bytes or indicate an uncertain
prior submission without a trusted retry binding, stop for specific reconciliation.
No generic JSON import, raw-POST console fallback or reset of submission history
is authorized by these tools.

## Qualification and deployment

The guarded default regression suite retains historical Regtest fixtures in an
isolated Regtest source export. Separate synthetic Mainnet/browser executions
exercise the actual enabled Mainnet profile. New tests cover the real Esplora
unknown-status shape, exact endpoint/body/TXID, rejection, timeouts, indexing delay,
already-known reconciliation, duplicate/concurrent submission, explicit retry,
network/byte substitution, saved-file recovery and preserved iframe state.

All original 84 source guards, nine SRI relationships and three reproducible
browser bundles must be checked. The repair is in native modules already present
in the 48-source/55-copy deployment policy. Node recovery tools/tests/documentation
are excluded from that policy. No CSP, workflow, server policy or credentials need
changing for this repair. Protected merge/deployment and owner approval remain
separate steps. No live Bitcoin submission is part of qualification.
