# Independent Professional funding review — candidate

This is a **public-only, offline** Mainnet transaction review utility, separate from emergency seed recovery. It cannot sign or send Bitcoin. It is not a hardware attestation. Do not enter recovery words, WIF, private keys, or personal data. An xpub is public-key material but exposes wallet activity; keep the files private and offline.

**Release gate:** This source candidate is not an authenticated customer release. Before use with real funds, obtain an authenticated release and platform dependencies through a trusted channel independent of the transaction-building website, verify the release signature with a separately trusted signing key, and qualify the workflow on the physical hardware. A hash published by that same website is insufficient. Do not download or install packages while verifying a real transaction.

1. Obtain the gift account xpub and master fingerprint independently from your Jade, not from the web-generated transaction. Use the Mainnet BIP84 account zero (m/84'/0'/0'). The xpub itself cannot attest its master fingerprint or its entire hardened origin.
2. Create an independent review JSON on a separate trusted offline device from your own gift records. Confirm the service P2WPKH script (or independently convert the approved service address to its script) from authenticated policy, and explicitly confirm the mining fee. Never copy the entire review from the website. The locator index for the current dedicated gift workflow is 1. Example structure (placeholders are not usable values):
   ```json
   {
     "network": "mainnet",
     "accountXpub": "independently acquired account xpub",
     "masterFingerprintHex": "eight lowercase hex characters",
     "releases": [{"date": "2030-01-02", "amountSats": 10000}],
     "locatorIndex": 1,
     "serviceScriptHex": "independently confirmed 0014... script",
     "miningFeeSats": 831
   }
   ```
3. From the website's signing review, download public transaction evidence under technical details. This file includes the unsigned PSBT and raw previous transactions; treat it as untrusted. Move it to the offline verifier without disclosing any seeds.
4. After qualified and authenticated installation of Python and the exact dependency, run:
   ```sh
   python -B verify_funding.py independent-review.json bc1q21-public-funding-evidence.json
   ```
5. Only a MATCH for the exact intended transaction is a successful review. Compare each printed destination and amount in order with the Jade, including service, locator, change and mining fee. STOP if anything differs, is unavailable or is not displayed clearly. Never substitute the website's own table for this independent review.

The verifier independently derives all release scripts, locator and change from the xpub, checks ordered outputs and PSBT origin metadata, and recomputes the fee from previous transactions whose TXIDs match the outpoints. It uses the existing independent Python reference primitives and coincurve's secp256k1 public-key operations; no browser application imports. It does not establish chain inclusion, unspentness, confirmations, service wallet ownership, the genuineness of the xpub, or Jade firmware behavior. It does not verify the beneficiary claim (which has its own output-origin check). This candidate supports new dedicated-wallet transactions only; older signed records remain supported by the original saved-record audit path.
