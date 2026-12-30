# Contributing to Judiciary Arc

Thank you for your interest in improving verifiable payment attribution and evidence verification.

## Guidelines

1. **Keep claims honest and evidence-backed.** Every adapter, test fixture, or research note must preserve exact receipt data, distinguish `SELF_CONSISTENT` offline checks from `VERIFIED` live RPC confirmation, and avoid claiming on-chain proof for off-chain economic facts (such as `ultimateEconomicCustomer` or commercial independence).
2. **Integer math only.** All token amounts and settlement arithmetic must use `BigInt` base units — never floating-point numbers.
3. **Run the full test suite before opening a PR:**
   ```bash
   npm test
   cd attribution-reference && npm test
   ```
4. **No secrets or personal paths.** Do not commit API keys, `.env` files, private RPC URLs, database credentials, or local filesystem paths.
5. **Preserve third-party licenses.** Recorded mainnet fixtures and reference snippets from external protocols must include their upstream source and license file in `licenses/`.

## Licensing of Contributions

- Code contributions are submitted under the **Apache License 2.0** ([`LICENSE`](./LICENSE)).
- Documentation and research contributions are submitted under **CC BY 4.0** ([`docs/LICENSE-CC-BY-4.0.txt`](./docs/LICENSE-CC-BY-4.0.txt)).

## Scope Note

Issues and pull requests should not assume official affiliation with Circle, Arc, ArcBounty, Virtuals Protocol, Sigvara, or ArcJobs.
