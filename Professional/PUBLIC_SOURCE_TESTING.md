# Public-source test profiles

## Current profile warning — December 14, 2026

Production source selects Mainnet. The manifest includes both historical Regtest
component expectations and newer Mainnet browser qualification. The runner does not
automatically isolate or switch network profiles. Its default command is an inventory
runner, **not a promise that the entire mixed manifest passes unchanged on Mainnet**.
Do not weaken assertions, edit the production profile or report optional failures as passes.

The retained qualification approach runs network-specific component cases in a separate
disposable source copy with the appropriate profile and matching integrity metadata;
Mainnet browser tests use the actual committed Mainnet runtime with intercepted services.
No application configuration is changed by this documentation. Exact candidate/profile,
source hashes, commands and failures belong in each qualification receipt. Do not apply
profile substitutions to the deployed checkout or use synthetic fixtures with real funds.

PR #44 retained 24 distinct passing cases: seven Python launcher cases, eleven existing
recovery/component cases in an isolated Regtest copy and six actual-launcher Mainnet
browser cases. The browser evidence combines five passes and a focused passing follow-up
for asynchronous CSP-event timing; it is not one uninterrupted all-green run. Preliminary
locator/readiness and Mainnet/Regtest setup failures remain in private evidence.
No new tests were run during this documentation update.

After setup below, targeted PR #44 commands for the unchanged Mainnet checkout are:

```sh
python -B -m unittest discover -s Professional -p test_standalone_recovery.py
node --experimental-loader=./Professional/recovery-proof/dependency-loader.mjs --test Professional/standalone-recovery.browser.test.mjs
```

The browser test starts the actual loopback launcher; external services are intercepted
and no real wallet, camera, signing or Bitcoin operation is performed. A passing synthetic
profile is not fresh live-provider/CORS or physical-wallet qualification. The existing
Regtest cases must be run separately in their isolated profile; do not append them to
that Mainnet command. New dependency installation and the full default runner were not
requalified in Stage 2C. The remaining runner mechanics and optional-profile descriptions
below retain their original scope; historical acceptance statements refer to their stage.

## Setup and manifest runner (profile isolation required)

Run from the repository root with Node 24.22.1 or compatible Node 24 (built-in SQLite
is required), Python 3.11+, and the committed dependency lockfile:

```
npm --prefix Professional/browser-integration ci
python -m pip install -r Professional/requirements-test.txt
node Professional/run-public-source-tests.mjs
```

Dependency installation is a separate setup step requiring registry access; the runner
never installs anything. This preparation reused installed dependencies; a clean
registry installation was not performed as part of this phase.

Use an existing Chromium-compatible browser by setting BC1Q21_TEST_CHROMIUM to its
full executable path. Linux automatically uses /usr/bin/chromium if present. If no
system browser is available, install the browser matching each Playwright version
or supply one explicit executable for both Node and Python. Missing browsers are
failures, not silent skips. BC1Q21_TEST_PYTHON selects the Python executable.

Examples:

```
# Linux/macOS, use an existing browser
BC1Q21_TEST_CHROMIUM=/usr/bin/chromium node Professional/run-public-source-tests.mjs
```

```powershell
# Windows PowerShell; substitute the existing browser's actual path
$env:BC1Q21_TEST_CHROMIUM = 'C:\Path\To\Existing\Browser\chrome.exe'
node Professional/run-public-source-tests.mjs
```

The manifest public-source-test-suite.json is authoritative. Default includes all
Phase 2B passing public Node component files, repaired applicable failures, current
wrapper/RAM tests, PDF-gating tests, and synthetic beneficiary verification. Subsets:

```
node Professional/run-public-source-tests.mjs --node
node Professional/run-public-source-tests.mjs --python
node Professional/run-public-source-tests.mjs --browser
```

The runner checks frozen-source.json before and after execution, starts only newly
created loopback test fixtures, denies source writes and Bitcoin/deployment commands,
and permits esbuild only through a write:false test adapter. No protected bundle
is regenerated. Both ESM import conditions and esbuild nodePaths resolve dependencies
from browser-integration/node_modules. The guards constrain trusted tests; they are
not an operating-system sandbox for arbitrary hostile native programs.

Python fixture listeners may reuse a port reserved by the same test run. Read-only
Git archive/show operations are allowed; only the specific core.autocrlf=true/false
command-local option is accepted. Guard logs and generated synthetic pages go to a
fresh OS temporary directory, never public assets. Source integrity is checked even
when a test fails. The wrappers preserve the application's security assertions;
missing setup, crashes and assertion failures produce a nonzero result.

## Optional and historical profiles — not hidden passes

The manifest lists every previously failing file outside default. None of the
following is claimed passing merely because it is optional:

- `legacy-coordinator`: retired SQLite/operator workflow, not the production
  browser-local path. Its corrected Node HTTP/security regression can be run with
  `node Professional/run-public-source-tests.mjs --legacy-coordinator` (Node only).
  The historical Python coordinator/package browser test remains unported: it
  expects hidden legacy controls, durable browser storage and the old handoff.
- `retail-comparison`: two tests require an independently supplied Retail
  Frontend/AESHelper.js and its documented environment. A third requires independent
  bip32 and tiny-secp256k1 test libraries. Do not copy Retail or introduce browser
  seed intake merely to run these optional historical comparisons.
- `private-hardware-replay`: the two same-gift browser scripts require explicit
  handoff and signed-frame arguments from privately held historical evidence.
  Never include those records in the public candidate. These are replay tests,
  not permission to operate a Jade or create signatures.
- `legacy-browser`: the eight named older browser modules preserve useful
  historical assertions but are not a current workflow acceptance suite. They
  expect direct child-page navigation, persistent browser state, pending legal
  terms, or an in-place packaging build. Their previously recorded failures remain
  outstanding. Current default tests cover wrapper entry, explicit PDF acceptance,
  exact plan amounts, stale-plan rejection, RAM reset, no Web Storage/cookies,
  beneficiary default denial, identity/funding/script/reorg/MTP checks, QR display
  and cryptographic component tests. Older visual/layout, every legacy planning
  branch, Windows Git-export and retired coordinator-browser behavior are not all
  re-proven by those replacement current-workflow checks.

Do not run in-place packaging/build commands while accepted files are frozen.
Testing those commands requires an independently writable disposable source copy
and separate authorization where the protected-file restriction applies.
The existing private-capture test embedded in jade-claim-normalization.test.mjs
remains skipped without its private evidence directory. Its other synthetic tests
run in default. This one skip is reported, never counted as a pass.

Historical tests of git archive HEAD do not verify uncommitted candidate files.
The current default packager test compares actual candidate bytes with generated
ZIP entries while mocking the bundle-build invocation; it does not certify a
new in-place production build.

Bitcoin-dependent and physical-hardware acceptance remains an explicitly authorized
manual activity outside every automated profile above. No new blockchain or hardware
acceptance occurred in Phase 2D. Private evidence remains excluded. Publication also
requires the separately tracked history/privacy and redistribution decisions.

## Independent emergency recovery qualification

The default suite includes a second Python/OpenSSL implementation using the pinned
cryptography test dependency. Missing dependencies fail explicitly. Predictable public
test words are disposable and must never receive money. No private words are accepted
by tests. See independent-recovery/README.md. The optional Core runner needs an existing
trusted bitcoind and creates a new isolated Regtest instance; it is not run by default
and must never be pointed at an existing node/datadir. No actual Core acceptance was
executed as part of that original public-source preparation or this documentation update.
The accepted November 29 owner-operated actual-Core qualification is separate evidence;
see the [current qualification record](docs/CURRENT_PRODUCTION_AND_ACCEPTANCE.md).
