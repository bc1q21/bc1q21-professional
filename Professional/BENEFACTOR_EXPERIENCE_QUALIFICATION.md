# Benefactor experience: consolidated findings register

This register distinguishes current source qualification, previously accepted
evidence and outstanding owner acceptance. No customer identifiers, wallet exports,
recovery words or private qualification records are published here.

Baseline is merged PR20, including PR19's eleven pre-funding corrections and the
HTTP200/unconfirmed plus raw404 submission repair. Successful real Mainnet creator
broadcast/confirmation and independent service-fee receipt are owner-reported
functional evidence, not newly executed tests. Live beneficiary discovery,
redemption and time-lock customer acceptance remain outstanding. M5.4 remains open.

| Finding | Reconciliation |
|---|---|
| 01 obsolete development warning | Existing active-network renderer/privacy warning retained; outdated static funding fallback replaced by accurate neutral verification guidance. |
| 02 inconsistent network notices | All customer-page static banner fallbacks are network-neutral while loading; runtime notices remain bound to the actual profile, never conceal a mismatch. |
| 03 past release dates | PR19 new-gift UI and underlying intake require today or later in the user's local calendar, matching read-only Retail source. A remaining Enter/forced-click navigation gap is now rejected by the shared schedule-validity gate before advancement. Final approval was already protected. UTC CLTV/maturity and historical recovery validation remain separate. |
| 04 premature plan-change warning | PR19 tracks an actual review/approval before showing invalidation copy; first manual entry remains quiet. Invalidation itself is preserved. |
| 05 changing Bitcoin allocation | Historical root cause: values() recomputed USD-to-BTC on every read and background quote refresh triggered changed(). PR19 fixes the integer target/conversion snapshot on amount Continue; manual drafts and target survive navigation. Explicit amount edit/reconversion invalidates review. Retain and regression-check this fix; do not introduce a second pricing engine. |
| 06 Plan ready overflow/stage copy | PR19 scoped wrapping/fixed-width totals retained, including split windows, correct stage-specific approval copy and price disclosures. |
| 07 wallet-change warning | PR19 distinguishes first import from genuine replacement while retaining all clearing/review requirements. |
| 08 receiving address prominence | Complete address, procedural acknowledgement and separate verification QR remain prominent and wrapping. No cryptographic ownership claim is added to a user-reported check. |
| 09 premature advancement | PR19 checkbox only enables explicit Continue; funding entry/monitoring cannot begin from acknowledgement alone. Back/uncheck/context changes stop progression. |
| 10 Add Funds prominence | Emphasized amount/address/QR/status with existing BIP21 amount, Copy, bounded polling and manual refresh. No new funding request, fee ceiling or calculation. |
| 11 navigation | Plain Back/Continue labels for navigation, descriptive accessible labels, existing destinations and invalidation retained. Meaningful signing, capture, broadcast and renewal actions keep explicit labels. |
| 12 discovery output | Investigation in DISCOVERY_OUTPUT_ASSESSMENT.md. Funding-history-only future gifts are technically feasible; hosted discovery/protocol change needs separate approval. Current 546-sat output and every existing gift remain unchanged. |
| 13 printable gift card | bc1q21 plus applicable optional professional branding; exact principal/schedule/TXID; gift-specific public access QR/full URL; twelve numbered static blank handwriting lines in two columns; no digital recovery-word fields/storage/transmission. |
| 14 independent beneficiary access | Gift-specific public fragment URLs now open a verified single-gift view without creator RAM; the generic public recipient URL remains the independent wallet-discovery route. Existing private-beta website authentication still applies; independent emergency recovery needs neither this website nor printed card. |
| 15 completion and exit | Done follows all final information/downloads/handoff material in the shared bottom navigation. A modal requires explicit private-backup, URL/card, handoff and control acknowledgements; Cancel/Escape preserves the session. Confirm revalidates the exact confirmed context, stops monitoring, clears temporary creator state and returns the top-level page to https://bc1q21.com/. Optional technical downloads remain optional. No delivery proof or Bitcoin action is implied. |

## Other recorded findings and acceptance boundaries

- Liability PDF bytes, affirmative acceptance and disclaimer-bypass guards retained.
- Suggested/manual allocation steps, exact total/dust/date validation, reviewed
  conversion snapshots, hypothetical-growth disclosures and approval invalidation
  retained. Bitcoin targets remain fixed; displayed USD is indicative.
- Account-derived paths, user-reported device acknowledgement versus cryptographic
  signature distinctions, stale signed/scanning messages and QR separation remain
  covered by accepted M5.1–M5.3/Package4 tests.
- Fee disclosures distinguish service, beneficiary-owned locator and estimated
  versus exact mining fees. No repricing of reviewed/signed transactions.
- No separate expiring payment authority is invented. Funding monitoring is public
  read-only work, gated by the acknowledged address and explicit funding entry.
- The owner's previously approved creator signing allowance, explicitly deferred
  from the broadcast repair, is fifteen minutes for new creator grants/SAME
  renewals in this candidate. Expired responses cannot be accepted automatically;
  renewal requires explicit consent and fresh exact checks. Existing expired
  grants are not extended in place. The prior package left beneficiary authorization at five minutes; the separately approved beneficiary correction package now grants fifteen minutes with exact combined signing/broadcast consent. Creator signing and broadcast actions remain separate; beneficiary grants remain internally distinct under its explicitly approved combined action.
- Beneficiary post-claim refresh, standard beneficiary branding, per-gift selection,
  independent recovery and recovery compatibility remain unchanged; no new live
  beneficiary qualification is claimed.
- Submission repair: exact TXID/raw checking, unconfirmed/hex404 handling, explicit
  same-transaction retry binding, retained uncertain outcomes, no automatic resend,
  no provider switching and no premature completion claim are retained.
- Existing password protection, CSP, SRI, owner-protected deployment, rollback and
  Retail isolation are unchanged. No mainnet configuration switch occurs here.

## Customer use and printing

Beneficiary URL: https://professional.bc1q21.com/recipient-gift-specific-prototype.html

Use a completely new browser session, authenticate to the existing private beta,
and import only the dedicated gift wallet's public account. Never enter the words
into the hosted website. Printed recovery lines are blank physical handwriting
space only. Whoever retains the words retains wallet control, subject to CLTV.

Printing is enabled only after the public URL QR is generated locally. The card
is a gift/recovery aid, not proof of confirmed funding. Preserve the confirmation
status warning until chain verification. Standard and personalized card examples,
responsive layouts, URL-only QR decoding and portrait print coverage use synthetic
public data. No physical words, actual wallet export or customer transaction are
used in screenshots or public tests.

## Carry forward

Owner review/merge and protected deployment remain separate approvals. Owner final
visual/print acceptance and short Jade scan/capture usability check remain; do not
repeat the whole qualified lifecycle without a material reason. Existing gift
compatibility is established by unchanged protocol/crypto source and synthetic
regressions, not a new live spend. Current source cannot establish which older
scripts were loaded in a session retained across deployments. Live beneficiary
redemption remains the next owner-operated test; no real Bitcoin operation is part
of this development package. Future locator removal is a separate owner decision.

## Completion lifecycle

Completion is available only on the confirmed handoff stage. Opening the dialog or cancelling never grants broadcast authority or clears information. Confirmation checks the unchanged account/plan/signed transaction and current confirmed stage before clearing creator RAM, the private plan-return record and presentation. It navigates the entire creator page, not the iframe, to the fixed corporate homepage. The application does not clear authentication cookies, downloaded backups, Bitcoin data or beneficiary state. Browser garbage collection is not a guarantee of forensic memory erasure. Existing shell pagehide/pageshow safeguards prevent history restoration from restoring creator authority. No automatic broadcast, retry, delivery verification or additional mandatory download is introduced.
