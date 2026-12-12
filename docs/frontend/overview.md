# Frontend — Current State

Location: [`frontend/`](../../frontend)

## What works

The React/Vite frontend connects an injected wallet, calls the FastAPI risk endpoint for an advisory assessment, and uses the escrow contract as the source of truth for loan state. The local demo and browser end-to-end journey cover loan requests, a manual local oracle attestation, single-lender full funding, full repayment, and transaction/event views. Wallet errors, unsupported network states, API failures, and contract read failures are surfaced in the UI.

The main screens are Dashboard, Apply for Loan, My Loans, Marketplace, My Portfolio, Loan Details, AI Insights, Compliance, and Help & Disputes. Wallet connection, activity, contract inspection, transaction status, and unavailable auto-invest information appear in dialogs or drawers. The interface is responsive and uses seeded local test data for the documented demo.

## Important limitations

- Risk scores and seed records are synthetic and are not validated lending decisions. Application history is self-reported and unverified.
- The API does not attest a result. A separate `RISK_ORACLE_ROLE` holder must attest a requested loan before funding; no trusted production oracle or approval policy is implemented.
- Loan lists filter only the latest 30 requests. Older records can be fetched by loan ID. Activity reads are bounded and on demand, not a complete index or alert feed.
- AI analytics, compliance controls, support submissions, yield claims, and auto-invest are unavailable. Their screens label this explicitly and do not simulate outcomes.
- The prototype has no production deployment, real identity verification, regulatory-compliance evidence, or production-ready wallet/oracle operations.

See the [frontend guide](../../frontend/README.md) for setup, local demo, testing, and detailed behavior.
