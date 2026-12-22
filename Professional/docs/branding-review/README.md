# Professional branding — draft visual qualification

Baseline: public Professional main commit `730a423dee93db0ab5c2f360955b620cb1c015fb`. The successful protected deployment run 51160718467 logged the same exact release.

The original 375 × 211 PNG is unchanged. The new image uses bold italic Roboto lettering in the existing blue palette; every pixel outside the title rectangle is identical (including the existing QR, shield, wordmark and Powered by text). No font files are shipped. The artwork is covered by the existing restricted branding policy. No Retail or Fundraiser repository, runtime or service was touched; `Professional/retail-mirror/` is the Professional application's own planner copy.

## Visual comparisons

All screenshots were produced locally using public synthetic fixtures with intercepted services; no live wallet, live provider, real recovery words or real transaction was used. The page's Mainnet wording is retained as in production; the fixture is not a usable funded gift.

- [Desktop creator](creator-1280.jpg)
- [Mobile creator](creator-375.jpg)
- [Beneficiary](beneficiary-1280.jpg)
- [A4 gift card](gift-card-1.jpg)

The other Professional screens (planner, funding, signing, completion, walkthrough) passed the exact image-reference/decode check. Both default and personalized/business-only card/header behavior were verified. Before and after gift cards each render on one A4 sheet.

## Impact assessment and qualification

Only default artwork references, accessibility labels, explicitly enumerated asset lists, the related standalone integrity pin, tests, and the branding permission notice change. Existing security policy, SRI values, CSP map, transaction/signing/recovery/financial logic and all three committed bundles are unchanged. Public visual evidence is intentionally outside the deployed allowlist.

Local results (Node 24.24.0, Chromium 143.0.7499.0 headless shell, pinned npm dependencies and verifier wheel):
- 60 deployment-control tests, 7 standalone recovery tests, 4 original-asset/layout tests, 3 diagnostics tests, 66 transaction/component verification tests, 7 Mainnet synthetic browser checks — all passed.
- Reviewed deployment policy, generated hosted CSP map and three deterministic bundle comparisons — passed.
- New pixel comparison proves that the source graphic outside the title region is preserved exactly.

The legacy frozen-source manifest already disagreed with 27 current-main files before this change. The exact same 27 mismatches remain; only previously valid branding pins are advanced, and the new logo is pinned. This pre-existing historical-suite limitation was not silently rebaselined. The current CI-selected tests above do not depend on that stale broad manifest. Local browser verification used simulated HTTP headers from the checked-in CSP map (not a live Nginx service or physical Jade). GitHub CI is still required for this candidate.

## Production gate

The candidate policy lists exactly one additional runtime PNG (49 source files / 56 destinations). The deployer compares policy bytes with the root-owned VPS policy; under separate owner approval, install the reviewed exact policy before a future merge/deployment. No deployment authorization is granted by this draft. Preserve the previous release and the separate exact-release approval process; never bypass the policy comparison.
