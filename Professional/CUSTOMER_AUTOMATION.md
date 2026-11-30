# Customer automation and explicit decisions

The active application remains Regtest-only. Automatic public blockchain reads
send public addresses or transaction identifiers and the connecting IP to the
selected independent service. Recovery words, private keys and personalized
branding are never sent. All customer state remains in the open page's memory.
Editing a service pauses checks; **Use this service** explicitly commits it.
There is no automatic provider substitution.

## Customer journeys

Creator: approve the plan → import the dedicated gift public account → check the
complete receiving address on Jade and acknowledge that user-reported check →
fund the displayed gift address externally → automatic confirmed-funding and fee
checks prepare the unsigned transaction → review exact outputs and explicitly
authorize signing → physically sign → capture the signed response (verification
is automatic) → separately consent to send → automatic confirmation monitoring →
private recovery-word backup and handoff. Address acknowledgement automatically
opens funding; returning to the address-check screen pauses progression until
Continue to funding. Entering review never authorizes signing.

Beneficiary: import the public account after query disclosure → automatic gift
discovery → select individual available releases, or explicitly choose **Claim all
available releases from this gift** → automatic draft preparation → Review selected
releases → explicitly authorize signing → physical signing → automatic signed-response
verification → separately consent to send → automatic confirmation and known-output
inventory refresh. The signed receipt is retained during refresh. Viewing the
remaining releases does not rediscover the wallet or erase that receipt.

Selection preparation is debounced but does not navigate away while the customer
is still choosing releases. Review selected releases uses the pending preparation;
it does not start a duplicate operation. A pre-review draft older than 60 seconds
is freshly prepared. Once exact review appears, outputs and fees are frozen.
Renewal and submission retain that exact reviewed rate and transaction.

## Finite budgets

| Operation | Schedule | Limits |
| --- | --- | --- |
| Discovery | Immediately after a validated new account or committed service; retries only on transient errors | Five-minute wall-clock window, 250 HTTP requests total; worker maximum 180 seconds per attempt, within that same window |
| Funding | Immediate; 10, 20, then 30 seconds after each completed check | Ten-minute wall-clock window, 250 requests; genesis and confirmed-output hints precede full original funding verification |
| Known-release availability | Every 30 seconds after completion, while no release is selected and no unsigned review is active; continues after a confirmed redemption with its receipt retained | Ten minutes, 250 requests; validated tip and known outspends; full known-output verification on change, never repeated full discovery |
| Selection preparation | 300 ms after the last explicit selection | One shared operation; 120 seconds, 250 requests; cancellation on selection/account/provider change |
| Confirmation | Immediate following submission attempt; 15 seconds for eight checks, then 30 seconds | Ten minutes, 250 requests; observes only the exact signed transaction; no submission capability |
| Post-redemption refresh | Within the confirmed-transaction check | Reuses remaining confirmation time/request budget; at most three total failed check attempts; no full rediscovery |

All intervals start after completion, never overlapping periodic requests.
HTTP request timeouts remain 15 seconds for funding verification and 20 seconds
for the transaction-network adapter. Discovery has a five-minute operation cap;
other individual operations are capped at 120 seconds or the remaining monitor
window. Hints are additionally bounded by their parent operation. Transient error
backoff is 5 then 15 seconds; the third consecutive failure pauses monitoring.
A longer valid Retry-After is honored, including pausing if it cannot fit the
remaining window. Invalid identity/evidence and exhausted budgets stop immediately.
No random jitter is used: a single page has one operation per task, and bounded
fixed intervals make recovery and tests predictable.

Hidden pages cancel active monitor reads and workers. Returning to visibility
resumes within the original wall-clock deadline, without resetting budgets.
Explicit Retry/Refresh controls remain after failure or budget exhaustion.
A paused/incomplete discovery is never represented as zero gifts.

## Security boundaries

The read scheduler permits GET only. Cancellation settles waiting fetch and worker
promises, rejects late publication and terminates the owned worker. Account,
provider, selection, revision and transaction contexts are checked around awaits.
Background polling never calls destructive selection invalidation and never grants,
renews or extends signing authority. The existing five-minute expiry and explicit
same-transaction renewal remain. Polling stops when a selection or exact review
would otherwise be changed. Claim-all captures only eligible outputs of one verified
gift snapshot; subsequent maturity never adds outputs to that selection.

Signing and broadcast remain separate explicit customer decisions. Broadcast is
outside the scheduler. An uncertain submission is observed, never automatically
retried. Network changes invalidate usable authorization; a previous signed claim
can be downloaded from RAM as a historical receipt, not reused as current authority.
Closing the page clears this temporary state.

## Qualification and deployment

Automated tests use public synthetic data, simulated hardware capture and isolated
Chromium. They do not replace physical hardware or live Mainnet/provider qualification.
The short Jade scan/capture usability check and owner visual review remain for M5.4.
M6 retains provider CORS, rate-limit, availability and Mainnet qualification.
M7 must include `Professional/customer-background.mjs` in the individually approved
runtime allowlist and reconcile cumulative hashes, caches, beneficiary same-origin
stylesheet CSP and its SRI-pinned shared controls. No production policy is changed
by this local preparation.
