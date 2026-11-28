# M2 — Independent services, pricing and reviewed fees

The active application remains pinned to Regtest. M2 does not activate Mainnet,
approve a Mainnet service destination, or authorize transactions.

## Provider decision and qualification

Preferred Mainnet candidate: `https://blockstream.info/api` (Blockstream Esplora).
Explicit alternative candidate: `https://mempool.space/api`. These are recommendations,
not automatic routing rules. The current independent-service URL remains selected
by the customer; no background wallet-query migration or cross-provider broadcast
retry is implemented. A provider change invalidates affected working approvals.
No bc1q21 proxy, coordinator or customer-data API is introduced.

The [Esplora API](https://github.com/Blockstream/esplora/blob/master/API.md)
documents genesis lookup, tip hash, block height and median time past, address UTXOs,
paginated address history, raw transactions, confirmation and best-chain status,
outspends, fee estimates, and raw transaction submission. These match the existing
adapter interface. [mempool API documentation](https://mempool.space/docs/api/rest)
also documents Bitcoin APIs and rate limits; its recommended-fees API differs from
Esplora's target-indexed fee estimates. Compatibility with `/fee-estimates` must be
verified before treating it as a drop-in alternative. No numeric rate allowance or
availability guarantee is assumed for either provider.

Cloud read-only probes were denied by the outbound proxy. Documentation is not live
qualification. Mandatory before Mainnet activation: actual browser CORS and preflight
behavior, availability, rate-limit responses, fee endpoint/schema compatibility,
all required endpoints and response limits, and deployment CSP compatibility.
Do not circumvent the proxy to obtain those checks.

Public services see the user's IP and queried addresses, transactions and timing.
Multiple providers can correlate queries if silently used in parallel; therefore no
such fallback exists. Only public account derivation remains local. No xpub, recovery
words, private key, application session or authentication credential is sent by these
service adapters. A service can lie about chain state: genesis and exact transaction
checks are essential but do not make the browser a consensus-validating Bitcoin node.
Address-history completeness and reorganizations remain operational qualifications;
Esplora's initial history response can include up to 50 mempool and 25 confirmed
transactions, while the current discovery reader fails closed above 25 rows. This
compatibility limitation must be addressed/qualified before Mainnet, not bypassed.

## Public BTC/USD pricing

The browser requests only
`https://api.coinbase.com/v2/exchange-rates?currency=BTC`, unauthenticated, without
cookies, referrer or a redirect-following fallback. This reuses a provider already
used by Retail, but not Retail's backend. Retail source was inspected read-only.
See [Coinbase exchange rates](https://docs.cdp.coinbase.com/coinbase-app/track-apis/exchange-rates).

Decimal strings and currency are validated. Retail's accepted 1,000–10,000,000 USD
range remains a fail-closed sanity bound. Conversion uses decimal integer arithmetic;
there is no implicit development price. Retrieval time is recorded, not misrepresented
as a provider-supplied market-tick timestamp. Freshness means recent retrieval, not
independent proof of market accuracy or an executable exchange quote.

Fresh: younger than 20 seconds. Stale display only: 20 seconds through five minutes.
Older, future-dated or invalid observations are unavailable. Stale/unavailable quotes
cannot create new USD conversions or growth projections. BTC planning remains usable.
Automatic refresh requires no customer click; reviewed satoshi amounts and their
conversion snapshot remain fixed. Editing invokes existing review controls again.
All pricing data stays in temporary browser memory; unavailable services never cause
an invented quote or a new application backend call.

## Transaction fees

Fee estimates are obtained from the selected, genesis-checked service. Target 6 and
12 values must be finite numeric positive sat/vB values within the existing 1,000
sat/vB ceiling. Conservative integer rounding and the existing 2 sat/vB construction
floor remain. Estimate observation metadata includes network, genesis and provider;
it is kept outside exact transaction commitments so receiving an identical new
estimate does not itself change transaction identity.

An estimate is usable for new preparation only within 60 seconds. A failed, malformed
or stale estimate can use the existing explicitly labelled 2 sat/vB Regtest fallback.
It is never presented as a live quote. A future active Mainnet profile requires a
fresh estimate; M2 supplies no Mainnet activation switch. Existing total-fee ceilings,
dust checks and transaction construction/signature verification remain in force.

Beneficiary preparation now obtains a fee estimate automatically. Following exact
transaction review, handoff, signing renewal, signed response acceptance and broadcast
verification retain the reviewed fee context. They refresh funding, maturity and
identity without repricing that transaction. Changed or spent inputs still fail.
A different fee requires a newly prepared/reviewed transaction; no signed bytes are
modified or automatically resubmitted. Estimated planning fees are distinct from
the exact satoshi fee in a prepared transaction and verified signed transaction.

## M7 deployment checkpoint

The planner meta CSP permits `'self'` plus only
`https://api.coinbase.com/v2/exchange-rates` for connections. No wildcard origin,
script source, frame policy or PDF policy was added. CSP path matching does not
constrain query parameters; the application fetch URL itself is fixed to currency BTC.
An installed server CSP can further restrict this and must be reconciled during M7.

The candidate static allowlist adds `Professional/bitcoin-price.mjs` and
`Professional/bitcoin-fees.mjs`, retaining the M1 network-profile module and all prior
entries (46 individual source entries total). No installed policy, nginx, adapter or
server was changed. New modules are native browser imports; accepted generated bundles
need no source change and must remain byte-identical. Deployment still requires owner
approval and separately verified packaging, allowlist and CSP compatibility.
