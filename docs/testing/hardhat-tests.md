# Hardhat Test Suite

Location: [`test/P2PLendingEscrow.test.js`](../../test/P2PLendingEscrow.test.js)

## Setup

Hardhat 3's Mocha/ethers testing stack is wired in [`hardhat.config.ts`](../../hardhat.config.ts) via three plugins:

- `@nomicfoundation/hardhat-ethers` — exposes `ethers` on a network connection.
- `@nomicfoundation/hardhat-mocha` — runs `.test.js`/`.test.ts` files under `test/` with Mocha.
- `@nomicfoundation/hardhat-ethers-chai-matchers` — adds Chai matchers such as `revertedWithCustomError`.

Each test creates its own network connection with `network.create()` (the non-deprecated replacement for `network.connect()`) and deploys a fresh `P2PLendingEscrow` in `beforeEach`.

## Running the tests

```powershell
npx hardhat test
```

Or, to run only the Mocha suite:

```powershell
npx hardhat test mocha
```

## Coverage

The suite covers the full single-lender repayment path, inclusive tier limits and adjacent invalid amounts, interest, duration and score bounds, oracle and administrative roles, pending and duplicate assessments, borrower-only actions, exact payments, invalid transitions, pause/unpause, and default at the due date. It also exercises failed ETH transfers, callback reentrancy attempts and overpayments, and prints gas used for one local lifecycle. Local helper tests cover input validation and chain safety.

These are targeted tests, not a coverage percentage, audit, or proof of production readiness. Broader adversarial and gas testing remain important; gas usage varies with transaction and network conditions.

## API tests

From the repository root, using the existing Python environment and model artifacts:

```powershell
.\.venv\Scripts\python.exe -B -m unittest -v backend.test_api
```

The tests exercise the real models with an in-process ASGI request, invalid inputs, unavailable models and inference errors. They time five requests after startup and require each to be under two seconds. This is a local sample, not a network, concurrency, cold-start, p95, or deployment latency guarantee.

## Frontend and browser tests

The frontend Vitest suite covers component behavior, wallet context, API response handling, escrow reads, and transaction helpers. The optional integration test can use a local RPC node and deploy a fresh contract.

The Playwright suite uses an injected test wallet and an unforked local Hardhat node. It verifies seeded states, unsupported-network handling, disabled unavailable features, loan assessment/request, manual oracle attestation, full funding, full repayment, and bounded activity/inspector reads. It does not use or validate real MetaMask permissions or public-network deployments.
