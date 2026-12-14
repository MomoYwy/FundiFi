# FundiFi Documentation

This folder documents the parts of the system that currently exist in the repository. It does not describe planned features until they are implemented and tested — see [`AGENTS.md`](../AGENTS.md) and [`.github/copilot-instructions.md`](../.github/copilot-instructions.md) for binding project rules.

## Contents

- [`contracts/P2PLendingEscrow.md`](./contracts/P2PLendingEscrow.md) - Contract state machine, roles, functions, events, errors, storage layout, and prototype security boundaries.
- [`testing/hardhat-tests.md`](./testing/hardhat-tests.md) - Hardhat/Mocha setup, contract and helper coverage, and validation commands.
- [`testing/ui-business-logic-template.md`](./testing/ui-business-logic-template.md) - Reusable procedure for manual UI business-logic checks and evidence capture.
- [`frontend/overview.md`](./frontend/overview.md) - Implemented React/Vite flows, unavailable features, and frontend limits.
- [`backend/overview.md`](./backend/overview.md) - FastAPI risk API, synthetic model artifacts, validation, and latency checks.
- [`backend/kaggle-training.md`](./backend/kaggle-training.md) - Kaggle execution notes and the work needed before real-dataset training.
- [`backend/lending-club-research.md`](./backend/lending-club-research.md) - Offline Lending Club baseline experiment and its research limitations.

## Status Summary

| Component | Current system state |
| --- | --- |
| `P2PLendingEscrow.sol` | Implemented and covered by the Hardhat/Mocha suite: request, oracle attestation, exact-value funding and repayment, tier bounds, pause, default, role checks, and adversarial transfer cases. |
| Local demo | `npm run demo` compiles and deploys a fresh escrow, seeds nine loans, starts the synthetic FastAPI models and the Vite UI, and prints the disposable address and wallet configuration. |
| React frontend | Implemented as a local prototype with wallet connection, advisory assessment, loan request/funding/repayment transactions, marketplace/portfolio views, contract reads, transaction status, bounded event reads, and explicit unavailable-feature screens. |
| Python backend | FastAPI `/predict-risk` and `/health`, synthetic XGBoost and K-Means artifacts, input validation, explicit model and inference failures, and in-process latency checks are implemented. |
| Automated testing | Contract/helper tests, backend API tests, Vitest and Testing Library tests, local-RPC integration tests, and Playwright browser journeys are present. |
| Manual UAT evidence | The root walkthrough documents real-MetaMask evidence steps and the Playwright flow documents disposable-wallet evidence. Repository docs do not claim that these local checks validate production security or lending performance. |

## Current Prototype Flow

1. A borrower connects an injected wallet and requests an advisory score from `/predict-risk`.
2. The UI validates the wallet network and Tier 1/Tier 2 bounds, then submits a wallet-signed `requestLoan` transaction.
3. The escrow starts with a pending risk score. An account with `RISK_ORACLE_ROLE` must submit a score and commitment before funding.
4. A different account funds the exact principal. The contract forwards the principal to the borrower and makes the loan active.
5. The borrower repays the exact contract-calculated principal plus accrued interest. A manager role may mark an active loan defaulted after its duration elapses.

## Prototype Boundaries

The current system is intentionally not production-ready. The synthetic model and local oracle are not trusted approvals, loan history is not verified, funding is single-lender/all-or-nothing, and there is no production authentication, database, fractional funding, installment schedule, decentralized oracle, compliance workflow, or real identity verification. `rmPerEth` is a one-day managed exchange-rate snapshot, not a live trusted external price feed.
