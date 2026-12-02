# Beneficiary customer experience: Corrections 16–26

The accepted benefactor baseline is merged PR21. Its fifteen corrections and
successful regression evidence are preserved. The owner reports a successful
first real Mainnet creator lifecycle and two confirmed beneficiary redemptions,
with no financial discrepancy. These are owner-reported functional outcomes,
not newly repeated physical tests or commercial-readiness qualification.

## Approved architecture and privacy

A gift-specific URL fragment contains a version/network identifier, the creator
transaction ID and only that gift's canonical CLTV redeem scripts/outpoint list.
It contains no account xpub, account origin/fingerprint, recovery words, private
key, branding, personal information, external URL or other wallet inventory.
Anyone holding it can inspect this gift's public schedule and scripts. Sharing
scripts before redemption reduces the privacy previously supplied by opaque
P2SH hashes; this tradeoff was explicitly approved. Fragments are not sent in
HTTP requests/referrers, but copies, browser history and printed cards still
carry the public data and should be handled appropriately.

The link is untrusted, not spending authority. Its canonical bounded encoding,
active network, script shape, dates, public keys and complete supported gift
output set are checked against exact transaction bytes. Funding confirmation,
best-chain status, maturity and outspends are independently queried from the
selected service. This is provider consistency verification, not an SPV or full
consensus proof. No database, shared runtime endpoint, new on-chain metadata or
transaction format was introduced. Unsupported/incomplete/invalid links fail
closed rather than silently exposing a different wallet's gifts.

The public page can display that gift before wallet connection. To redeem, the
connected account must derive the exact release keys/scripts. A different wallet
is rejected; changing the URL fragment ends the old temporary session and reloads a fresh public view, never preserving spending authority; gift-link access never runs wallet-wide address-history discovery.
The generic recipient page remains the separate independent wallet-discovery
route. Existing gifts need no new record, link, manufacturer or other secret for
supported independent recovery. Historical USD at creation and an exact creation
instant are not recorded in Professional's public transaction format; they are
not fabricated. A known confirmation timestamp is labelled as confirmation,
not the benefactor's creation time.

## Correction register

| Item | Disposition |
|---|---|
|16 Retail presentation / gift access|Standard bc1q21 header, overview/total, public confirmation facts, per-gift schedule/history and release selection. Public gift-only fragment links and QR; generic recovery retained. Capture is acknowledged, glare guidance and indeterminate progress are shown, and verified discovery advances automatically. Duplicate per-release transaction reads are grouped per gift without weakening checks.|
|17 claim review|Structured selected releases, gross BTC/sats, exact mining fee, net payout, complete destination and status; technical path/rate/locktime details are separate.|
|18 destination|Unchanged BIP84 account0 receiving `/0/1`, P2WPKH, derived exclusively from the imported dedicated public account. Fresh preparation binds that script and finalization audits exact outputs/signatures. It is an unrestricted receiving output, controlled by the same wallet. Reuse links withdrawals and remains the existing architecture. No hardware verification claim or external destination entry.|
|19 authorization|Beneficiary allowance is fifteen minutes. Expiry, fresh SAME renewal, exact digest/version/network/provider/account binding and independent camera operation are preserved.|
|20 signed/terminal presentation|Readable exact summary, truthful signed/submitted/mempool/confirmed states, public transaction link, optional download below primary information.|
|21 simplified submission|Explicitly approved combined informed action grants separate internal signing and broadcast consents for one exact claim and expiry. Verified response automatically sends only with still-valid broadcast consent and fresh preflight. A scan alone is never consent. Expired consent retains the signed receipt and requires explicit renewal, not another signature. No automatic uncertain retry.|
|22 acknowledgement|Reliable exact mempool observation acknowledges submission immediately, with confirmation pending. Known gift inventory updates automatically; selected/pending releases cannot be selected again. One bounded read monitor follows retained receipts across consecutive claims without granting authority. Manual recovery controls appear only for exceptions.|
|23 terminology|Retail source establishes Ready, Locked, Pending confirmation, Claimed, Checking status... and Status unavailable. Colours are ready #10b981, pending/locked #f59e0b, claimed #4444ef. Unknown spend evidence is not called confirmed.|
|24 claim isolation|Root cause of initial SAME label: invalidation cleared authority but did not reset button wording/placement. New preparations now reset both; new claims require fresh consent. Capture/file callbacks bind their original claim revision. Prior receipts are optional history, not authorization.|
|25 stable status|Direct last-response overwriting reproduced the reported oscillation mechanism; original live provider execution remains unrecorded. Last verified observation and current availability are tracked separately, reordered results are rejected, and missing lookups check original input spends. One miss is not proof of disappearance; conflicts/reorg/errors are explicit and do not cause automatic resend. Recovery retry remains explicit and exact.|
|26 fully claimed gift|Original principal, release dates, claimed statuses and transaction history remain, with zero remaining gift balance and no claim/retry actions in the normal completed overview. Unrestricted wallet balances, including previous payouts and the unchanged discovery output, are separate.|

## Safeguards and acceptance

No transaction engine, fee formula, derivation, CLTV, network activation, service
policy, emergency recovery, disclaimer or discovery-output change. Mainnet stays
in the already approved baseline configuration. Ordinary creator signing and
separate creator broadcast consent are unchanged; only beneficiary interaction
has the explicitly approved combined consent. Each signed claim is verified
against its exact prepared transaction and selected account; all fresh funding,
maturity, fee and provider checks remain. No repricing of approved/signed bytes.

All state, consents, pending locks and receipts stay in the open page's memory;
account/provider changes and departure stop their work. A new browser session
uses fresh chain verification, not persistent client locks. Conflicting or missing
provider evidence is not a consensus proof of transaction disappearance. Never
retry an uncertain payment automatically or silently switch providers.

Discovery is bounded to five minutes; each monitoring operation is bounded to ten
minutes and a shared 250-request budget, 120-second per-operation timeout, with
15-second initial /30-second subsequent receipt polling. Failures use the existing
bounded backoff and explicit recovery. Known outputs are checked without repeated
wallet-wide discovery. Multiple retained receipts share one read-only monitor.

Automated tests use synthetic accounts/transactions and simulated provider
responses. They do not establish owner visual, physical Jade, printer/QR-scanning
or another real Mainnet lifecycle acceptance. Those remain owner-operated. Long
24-release gift links contain more printable public data than a generic URL;
print pagination and physical scan usability are recorded separately. The full
historical USD fields of Retail cannot be reproduced without additional trusted
metadata, so no price/creation history is invented.

Deployment remains owner-protected, password-protected and isolated from Retail.
No additional runtime file, CSP permission, server policy entry or dependency is
needed; existing source bundles/SRI and integrity records are regenerated. No
server/settings/credential change, merge, deployment or real Bitcoin operation is
part of this development package. Overall beta qualification remains open.

The final source review also corrected a claim-all display/selection edge case:
when an outspend response lagged a locally pending receipt, the shortcut could
include that disabled release. Preparation already rejected pending inputs; the
shortcut now excludes them before computing its count, amount and selection. A
regression checks two eligible releases while the third remains locally pending,
with no additional authority or POST.
Confirmed local receipt inputs remain protected from reselection even if a
provider's outspends lag. Confirmed-redemption/unspent-input contradictions fail
closed and surface an availability error, including while a later unsigned claim
is being reviewed; they never authorize retry or another claim on those inputs.
