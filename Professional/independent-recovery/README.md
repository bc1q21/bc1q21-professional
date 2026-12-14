# Emergency recovery without a hardware manufacturer

This separate terminal tool is for emergency independent recovery, not the normal
hosted experience. The sole secret is Wallet B's 12 English BIP39 words, with NO extra
BIP39 passphrase. Do not enter real words into websites, chat, arguments, environment
variables, files or online computers. Never use the predictable test phrase with money.
The checked-in active profile is Mainnet, as recorded in the
[current baseline](../docs/CURRENT_PRODUCTION_AND_ACCEPTANCE.md). Earlier Regtest
and actual-Core evidence remains baseline-specific; the PR #44 browser integration
repair does not change this terminal implementation or newly qualify a real recovery.

## Prerequisites and trust

Retain this public source, its checksums, Apache license, dependency notices, lockfile,
BIP39 wordlist notice and a verified Node runtime/dependency distribution before the
website disappears. Source commands need the already locked browser-integration
Node dependencies through the repository dependency loader; no manufacturer API is used.
A reviewed self-contained distribution can avoid npm at recovery time, but is not a
substitute for source/notices. Public network data is the other required input.

Use a trusted physically offline computer for `offline-cli.mjs`, and a separate online
computer for `online-cli.mjs`. Never reconnect a seed-handling live OS/session. Disable
swap, hibernation, crash dumps and recording where practical; securely retire the session.
The tool blocks its own network/child-process APIs as defense in depth, NOT an OS sandbox.
JS strings, BigInts, runtime copies and OS memory cannot be reliably erased. It best-effort
clears mutable key buffers. A compromised OS can steal words. Windows ACLs must protect
transfer files; POSIX mode 600 alone does not establish Windows protection.

## Procedure

Commands below run from the retained repository root with its locked dependencies.
Use `node --experimental-loader=./Professional/recovery-proof/dependency-loader.mjs`
as the Node prefix for source commands. No shell command contains recovery words.

1. OFFLINE: `node [loader options above] Professional/independent-recovery/offline-cli.mjs account accounts.json`.
   Enter the words at the hidden terminal prompt. Only public accounts are exported.
   The current Mainnet profile derives account zero at m/84'/0'/0'. An independently
   isolated Regtest profile supports its two historical coin types. Do not relabel a
   Regtest public-account envelope as Mainnet.
2. Transfer only accounts.json to the ONLINE computer. Public accounts reveal wallet
   activity; protect them privately even though they cannot sign.
3. ONLINE: `node [loader options above] Professional/independent-recovery/online-cli.mjs discover accounts.json https://blockstream.info/api inventory.json`.
   The independently selected service must provide correct-network full address history,
   raw transactions, outspends, MTP and fresh fees. No creator inventory or ID is supplied.
4. Inspect inventory, then ONLINE:
   `node [loader options above] Professional/independent-recovery/online-cli.mjs prepare inventory.json https://blockstream.info/api proposal.json 0 0`.
   The last numbers select an account and release indices (comma-separated for multiple
   mature releases of the same gift). Immature, spent, malformed or uneconomic claims fail.
5. Transfer proposal.json OFFLINE. Run
   `node [loader options above] Professional/independent-recovery/offline-cli.mjs sign proposal.json signed.json`.
   Enter words privately, review exact outpoints, payout, mining fee, locktime and own
   derived destination, then type SIGN. No service fee is charged on redemption.
   The signer reconstructs and compares the exact request; a substituted payout or
   unrelated key is rejected. Public chain evidence is not a standalone proof of work.
6. Transfer only signed.json ONLINE. Inspect it and explicitly run
   `node [loader options above] Professional/independent-recovery/online-cli.mjs broadcast signed.json https://blockstream.info/api APPROVE`.
   Exact signatures/bytes and fresh eligibility are rechecked. Never automatically
   switch providers or blindly resend an uncertain broadcast. Use the `observe` command
   with the same signed file/service URL to reconcile. Refresh discovery after confirmation.

Every output file must be NEW; overwriting is rejected. Public files contain no words,
private keys or seed. Signed transactions and public accounts remain privacy-sensitive.
The offline signer only pays the same wallet's /0/1 destination. Fees cannot silently
change after signing. Bitcoin consensus, not a provider's assertion, enforces CLTV.

## Public protocol and compatibility

See [the recovery protocol](../INDEPENDENT_RECOVERY.md): standard BIP39/BIP32, account m/84'/coin'/0', funding
/0/0, payout /0/1, release /1/0..23, P2SH CLTV UTC dates, locator /0/3..22.
Discovery uses spent-inclusive confirmed locator history and optionally funding history
for old markerless same-wallet gifts. Finite date/key/history bounds fail explicitly;
this is not arbitrary-wallet discovery. Separate-wallet historical gifts without a
locator need an independently indexed public P2SH candidate set; funding-history discovery
alone cannot guarantee finding them. The reference accepts full public chain candidates.
No additional secret or proprietary record is required cryptographically, but a public
index/full historical chain source is needed. A pruned node may lack required history.

reference_recovery.py is a second implementation using Python stdlib plus cryptography's
OpenSSL secp256k1. It imports no Professional engine. It checks BIP39, derives keys,
scans public chain candidates, reconstructs CLTV scripts and signs a mature claim. Its
interactive CLI consumes words privately and public JSON containing mediantime and
transactions [{rawTransactionHex,unspentVouts}]. A complete independent public index is
required for coverage; an arbitrary JSON file is not proof of completeness or consensus.
It is a reference, not an external audit or a fully packaged replacement wallet.

## Evidence and limitations

Known public BIP39 vectors agree with an independently supplied scure implementation.
Node synthetic replay and Python/OpenSSL signatures pass local independent verification.
Mocked submission/confirmation is clearly distinguished from the optional Core runner.
At the original preparation stage, actual Core broadcast/confirmation had not run
in that environment because no trusted executable was available. Later November 29
actual-Core qualification is accepted as separate owner-operated evidence; it was not
repeated for PR #44 or this documentation change. No real funds, hardware reset,
production change or Mainnet activation occurred in this documentation assignment.
The Step 168.56 terminal adapter correction integrates spending-transaction inspection
for partially redeemed gift rediscovery; it does not change derivation, scripts, CLTV
or signing. Targeted regression evidence supplements the retained consensus evidence.

The service URL in the examples is the explicitly selected Mainnet public service,
not a promise of future uptime or indexing completeness. Use the same selected service
through discovery, preparation and reconciliation. For an isolated Regtest copy, use
its correct-network local adapter instead. Never switch silently or use these commands
as authorization to transact. The offline signer and online broadcast APPROVE remain
separate explicit operations.
