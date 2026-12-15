# Frontend — Current State

Location: [`frontend/`](../../frontend)

## What works

The React/Vite frontend connects an injected wallet, calls the FastAPI risk endpoint for an advisory assessment, and uses the escrow contract as the source of truth for loan state. The local demo and browser end-to-end journey cover loan requests, a manual local oracle attestation, single-lender full funding, full repayment, and transaction/event views. Wallet errors, unsupported network states, API failures, and contract read failures are surfaced in the UI.

The main screens are Dashboard, Apply for Loan, My Loans, Marketplace, My Portfolio, Loan Details, AI Insights, Compliance, and Help & Disputes. Wallet connection, activity, contract inspection, transaction status, and unavailable auto-invest information appear in dialogs or drawers. The interface is responsive and uses seeded local test data for the documented demo.

The implemented experience also includes:

- Account and chain-change handling, including a block on unsupported networks.
- Tier 1 and Tier 2 principal validation and an exact on-chain native-token quote before signing.
- Advisory API loading, response, validation, and connection-error states.
- Marketplace and portfolio pagination in batches of 30 with loan-ID lookup.
- On-demand lifecycle-event reads bounded to 2,000 blocks and at least two confirmations.
- Vitest/Testing Library unit checks and Playwright checks with a test-only injected wallet.
- A complete disposable Hardhat demo, including seeding and account-role walkthrough guidance.

## Important limitations

- Risk scores and seed records are synthetic and are not validated lending decisions. Application history is self-reported and unverified.
- The risk endpoint does not attest its result. The separate local attestation endpoint accepts a caller-supplied score rather than verifying an assessment. A `RISK_ORACLE_ROLE` holder must submit a score before funding; no trusted production oracle or approval policy is implemented.
- Loan lists filter only the latest 30 requests. Older records can be fetched by loan ID. Activity reads are bounded and on demand, not a complete index or alert feed.
- AI analytics, compliance controls, support submissions, yield claims, and auto-invest are unavailable. Their screens label this explicitly and do not simulate outcomes.
- The prototype has no production deployment, real identity verification, regulatory-compliance evidence, or production-ready wallet/oracle operations.

See the [frontend guide](../../frontend/README.md) for setup, local demo, testing, and detailed behavior.
