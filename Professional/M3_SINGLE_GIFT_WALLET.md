# M3 — One dedicated gift wallet

## Customer ownership model

Wallet A is the benefactor's independent personal wallet. It only funds Wallet B.
Do not import Wallet A into Professional or disclose its recovery words or keys.

Wallet B is a fresh, independent 12-word gift wallet generated offline on Jade Plus.
Use Single Sig, Native SegWit, account zero, without a separate BIP39 passphrase.
Professional imports only its public account export. Public data alone cannot prove
that a wallet is new, has exactly 12 words, or has no additional passphrase; those
are offline setup responsibilities. The browser must never request the words.

One account supplies B's funding key at /0/0, change at /0/1, release keys at /1/i
and discovery at /0/3 for the normal fresh-gift workflow. The same 12 words are
privately handed to the beneficiary. They control all residual funds, change and
other accounts/gifts under that seed. Reuse can expose other gifts; retaining the
words retains spending capability after applicable locks. Handoff is not proof of
exclusive beneficiary control. The service destination remains independently pinned.

## Address verification and actual signing

The imported account is labelled public-only, not possession-verified. Before
funding, the user must report checking the exact receiving address on Jade Plus.
The acknowledgement binds network, genesis, account identity, origin, script and
wallet digest; account replacement or withdrawal invalidates it and downstream
funding/signing approvals. Provider changes invalidate funding and transaction
approvals, but an unchanged address needs no repeated hardware check.

[Blockstream's address-check procedure](https://help.blockstream.com/blockstream-jade/use-jade-air-gapped/verify-receive-addresses-with-an-air-gapped-jade-plus)
describes scanning a Bitcoin receiving-address QR on Jade Plus, comparing its full
address and waiting for the device to confirm ownership. A failed check does not
authorize funding. The browser cannot attest that the user actually did this:
its status says USER-REPORTED address check, not cryptographic possession proof.
Physical qualification with the user's device/firmware remains required.

The active application is still Regtest-only. Jade Testnet uses a tb1 representation;
Bitcoin Core Regtest receives at bcrt1. The application independently decodes both
to the exact same output script and labels the tb1 QR as device-verification only.
Never fund that Testnet representation. The exact Testnet/legacy-origin device-check
procedure is not claimed physically qualified by software tests or Mainnet help text.
If the device cannot confirm the address, do not acknowledge or fund it.

No hypothetical identity PSBT, 3,046-sat proof threshold or replacement message-signing
protocol is used by the normal customer path. Historical proof APIs and signed-record
verification remain for regression/recovery compatibility; they are not a shortcut
through current customer intake. Actual confirmed funding, full public derivation,
transaction review, five-minute exact-request signing authorization/renewal, physical
air-gapped signing, signature verification, CLTV checks and controlled broadcast remain.
Equivalent valid inputs retain the accepted transaction bytes and change ownership.

## Mandatory M4 gates — recorded, not implemented here

- Qualify beneficiary restoration of the same 12 words on Jade Plus, including a
  different compatible device rather than relying on the creator's physical unit.
- Preserve air-gapped hardware signing throughout redemption. Never introduce browser
  seed/private-key intake, hot-wallet signing or Retail redemption as a Professional
  customer alternative. Software signing fixtures are tests only.
- Preserve standard public derivation/PSBT boundaries so additional compatible
  air-gapped hardware can be qualified in future; currently Jade Plus is supported.
- Qualify recovery without the creator, original device or hosted website, using
  the published implementation/compatible independent tooling and Bitcoin chain data.
- Preserve package-independent discovery, exact script reconstruction, MTP maturity,
  unspent checks, exact transaction authorization and cryptographic verification.
- Resolve the deferred Esplora discovery-history limit and qualify pagination.

## Scope and deployment

Mainnet remains disabled. No Mainnet service-fee destination is configured in M3;
that approval is separate. M1/M2 controls and financial policies remain in effect.
No Bitcoin lifecycle, live funding, physical hardware or restoration operation is
performed by the automated checks. New browser checks use synthetic public exports
and simulated user acknowledgement, never claim device attestation.

Native module paths are reused; the 46-entry candidate deployment allowlist is
unchanged. Rebuilt browser artifacts and integrity/provenance hashes must match.
M7 must still reconcile the installed allowlist and M2 Coinbase CSP permission.
This correction authorizes no deployment, Mainnet activation or production changes.
