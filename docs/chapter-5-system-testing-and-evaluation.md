# Chapter 5: System Testing and Evaluation

## 5.1 Testing Strategy and Environment Setup

FundiFi is intended to combine an off-chain risk assessment service, an EVM smart contract, and a web application. Verification of such a system should therefore be conducted at three complementary levels. Unit testing checks isolated validation rules, model and contract functions, and user-interface utilities. Integration and end-to-end (E2E) testing verifies data and state transitions across service boundaries, including the hand-off between an API assessment and an on-chain loan. User acceptance testing (UAT) evaluates whether representative borrowers, lenders, and administrators can understand and complete their tasks safely.

The current workspace contains an initial implementation, not the complete integrated platform described by the target workflows. Test status in this chapter is based on the tracked source and test files available in the workspace. “Present, not executed” means a test is in source but no successful run result was available. “Not implemented” means the source does not currently provide the relevant component or behavior. Expected results describe the behavior a future test should verify; they are not reported as observed results.

The terminology `USER_ACCOUNT`, `LOAN_APPLICATION`, `BEHAVIORAL_AUDIT_LOG`, and `LENDER_INVESTMENT` is retained as design-level vocabulary from the requested Chapter 4 framing. No corresponding database schema or persistence layer was found in the repository. Similarly, the requested `LoanEscrow` lifecycle names are not the current contract model: `P2PLendingEscrow` defines `Requested`, `Active`, `Repaid`, and `Defaulted`.

### 5.1.1 Verification layers

| Layer | Purpose | Current scope and evidence |
|---|---|---|
| Unit Testing | Verify individual contract, API, ML, and frontend behaviors against defined inputs and boundary conditions. | Eleven Hardhat/Mocha contract tests and eighteen FastAPI/Pytest API tests pass. No dedicated frontend unit-test suite or unit-testable FundiFi frontend component is present. |
| Integration & E2E Testing | Verify that application data, risk results, signatures, contract state, and user-interface state remain consistent across component boundaries. | No database integration, signing service, transaction-linking route, or frontend-to-contract/API workflow is implemented in the inspected source. |
| UAT | Assess task completion, comprehensibility, error feedback, and usability with representative end users. | No UAT scripts, recorded user feedback, or acceptance results were found. Scenarios below are proposed, not completed. |

### 5.1.2 Environment and tooling

The repository configures Solidity `0.8.20` in `hardhat.config.ts`, with Hardhat 3, Mocha, Chai, the Hardhat Ethers plugin, and OpenZeppelin Contracts `^5.6.1` declared in the root package manifest. The existing contract tests create a local Hardhat network connection and deploy a fresh `P2PLendingEscrow` before each test; they do not require a live RPC endpoint.

The backend dependencies in `requirements.txt` include FastAPI, Uvicorn, XGBoost, scikit-learn, pandas, NumPy, and joblib, alongside Pytest and HTTPX for API tests. `backend/main.py` implements the API and loads two model artifacts from `backend/models/`. `backend/train_model.py` builds synthetic training data and trains the classifier and anomaly model. `backend/test_main.py` contains API unit tests. No PostgreSQL driver, ORM, database configuration, schema, migration, or query module was found.

The frontend is a React 19/Vite application written in JSX, not TypeScript. Its manifest declares Ethers.js 6 and Axios, but the inspected application source is still the Vite starter and does not use either dependency for FundiFi workflows. Its available scripts are `dev`, `build`, `lint`, and `preview`; there is no frontend test script or frontend test directory in the workspace.

The documented contract test command is:

```powershell
npx hardhat test
```

After restoring the root npm dependencies, `npx hardhat test` completed with 11 passing Hardhat/Mocha tests. Backend unit tests execute with `python -m pytest -q backend/test_main.py`; 18 tests pass. The frontend lint check and production build pass. API response-time benchmarking and UAT findings remain to be collected, while the synthetic model training run produced a hold-out ROC-AUC of 0.728.

## 5.2 Unit Testing

### 5.2.1 Smart-contract tests

The implemented contract is `P2PLendingEscrow`, a single-lender escrow contract. The existing suite in `test/P2PLendingEscrow.test.js` tests its contract-level happy path, a Tier 2 lower boundary, funding before risk assessment, and pause behavior. It does not implement a loan marketplace factory, fractional funding, installment repayments, yield claims, expiry refunds, or nonce-based signature verification. These requested cases are therefore recorded as gaps rather than attributed to the current contract.

| Test ID | Module / Component | Scenario / Input Condition | Expected Behaviour | Actual Result / Status |
|---|---|---|---|---|
| SC-01 | `P2PLendingEscrow.requestLoan`, `submitRiskAssessment`, `fundLoan`, `repayLoan` | Request a Tier 1 loan, submit an oracle risk score, fund with the exact principal, then repay the computed amount. | The loan progresses `Requested` → `Active` → `Repaid`; principal is forwarded to the borrower, and principal plus duration-based interest is forwarded to the lender. | Passed. |
| SC-02 | `withinTierCap` / `requestLoan` | Request principal equivalent to RM 3,001 using Tier 2. | The inclusive Tier 2 lower boundary is accepted. | Passed. |
| SC-03 | `fundLoan` | Attempt to fund a requested loan before a risk-oracle assessment is submitted. | Revert with `RiskAssessmentPending`; a borrower-supplied score cannot authorize funding. | Passed. |
| SC-04 | `pause` / `requestLoan` | Pause the contract, then attempt a new loan request. | The request reverts with OpenZeppelin's `EnforcedPause` error. | Passed. |
| SC-05 | Constructor, `submitRiskAssessment` | Deploy with a zero exchange rate; submit scores above `1e18`; submit a risk assessment from an account without `RISK_ORACLE_ROLE`; submit twice. | Reject zero exchange rate and out-of-range scores; reject unauthorized or duplicate assessments. | Unauthorized submission, duplicate submission, and invalid loan ID are tested. Zero exchange rate and out-of-range risk score still need tests. |
| SC-06 | `requestLoan` tier and parameter validation | Test the Tier 1 RM 500 and RM 3,000 limits, Tier 2 RM 3,001 and RM 15,000 limits, values immediately outside each limit, interest-rate cap, duration bounds, and invalid tier/input values. | Accept only amounts within the selected tier; reject out-of-tier amounts, rates above 5,000 basis points, durations below one day or above 3,650 days, and invalid inputs. | Tests cover RM 3,001 Tier 2 lower bound, amounts below Tier 1 and above Tier 2, rates above the cap, and durations outside the limits. Exact Tier 1 and Tier 2 upper boundaries remain untested. |
| SC-07 | `fundLoan` | Test borrower self-funding, underpayment, overpayment, repeat funding, and funding from an ordinary lender. | Reject borrower self-funding, non-exact value, and non-`Requested` state; allow a non-borrower to fund exactly once after assessment. | Borrower self-funding and underpayment are tested. Overpayment and repeat/non-`Requested` funding cases remain untested. |
| SC-08 | `repayLoan` | Test a non-borrower caller, incorrect payment, repayment before funding, and a second repayment after the loan is repaid. | Only the borrower can repay an `Active` loan; payment must equal `repaymentAmount`; invalid or repeated transitions revert. | Non-borrower repayment and underpayment are tested. Overpayment, repayment before funding, and repeated repayment remain untested. |
| SC-09 | Default handling (`markDefaulted`) | An authorized manager attempts to default an active loan before and after `startTime + duration`; test an unauthorized caller and repeat default. | Reject early, unauthorized, or invalid-state calls; after the full duration, transition `Active` → `Defaulted`. | Early default rejection and the post-duration `Active` → `Defaulted` transition are tested. Unauthorized and repeated default cases remain untested. The implementation has no separate grace period. |
| SC-10 | Requested `LoanMarketplace` factory deployment | Deploy a factory and create escrow instances, if a marketplace factory is added. | Each created instance has the expected configuration and isolated loan state. | Not implemented: no `LoanMarketplace` or factory contract was found. |
| SC-11 | Requested `fundPool` fractional funding | Multiple lenders contribute partial amounts until the target principal is reached. | Track contributions without exceeding the target and activate/disburse only on full funding. | Not implemented: `fundLoan` accepts the exact principal from one lender; there is no pool. |
| SC-12 | Requested `repayInstallment`, `claimYield`, `claimRefund` | Repay in installments; claim pro-rata yield; claim funds after expiry. | Enforce installment accounting, proportional lender claims, and expiry eligibility. | Not implemented: repayment is one full payment through `repayLoan`; no yield or refund claim functions exist. |
| SC-13 | Requested ECDSA signature and nonce replay protection | Verify a signature over the intended loan/risk payload, reject a modified payload or unauthorized signer, and replay an already-used nonce. | Accept only a valid authorized signature once; reject invalid signatures and nonce reuse. | Not implemented. `RISK_ORACLE_ROLE` gates the on-chain risk submission, but the contract does not verify an ECDSA signature or maintain a nonce. |

### 5.2.2 Backend and AI/ML tests

`backend/main.py` validates a wallet-address pattern, requested amount, borrowing frequency, and repayment velocity using Pydantic fields. It calls the XGBoost model's `predict_proba` and uses the K-Means model, scaler, suspicious-cluster list, and distance threshold to raise risk for anomalous cases. Category boundaries are `LOW` below `0.33`, `MEDIUM` from `0.33` to below `0.66`, and `HIGH` at or above `0.66`. Approval is false at scores of `0.50` or above, or when an anomaly is flagged.

The API defines a risk category with `LOW_THRESHOLD = 0.33` and `HIGH_THRESHOLD = 0.66`. In addition, `REJECTION_THRESHOLD = 0.50` now makes `approved` false at a score of `0.50` or above, or whenever a K-Means bust-out/anomaly flag is raised. These remain separate concepts: category communicates the 0.33/0.66 band while approval applies the 0.50 business threshold.

| Test ID | Module / Component | Scenario / Input Condition | Expected Behaviour | Actual Result / Status |
|---|---|---|---|---|
| BE-01 | `RiskRequest` validation | Submit a malformed wallet address, amount below RM 500 or above RM 15,000, frequency outside 0–1,000, or velocity outside 0.0–1.0. | FastAPI/Pydantic rejects invalid input with HTTP 422; valid boundary values are accepted by schema validation. | Passed in API tests for invalid wallet, amount, frequency, and velocity. Valid amount endpoints were exercised manually in the UAT preparation check. |
| BE-02 | Behavioral features | Supply `requested_amount`, `borrow_frequency`, and `repayment_velocity`. | Any feature derivation should be deterministic, documented, and use the exact model feature order. | No behavioral-feature calculation service is present. The API accepts these values directly; `train_model.py` synthesizes training features. |
| BE-03 | XGBoost fraud/default probability | Run inference on valid features with a loaded classifier, including controlled low- and high-risk fixtures. | Produce a finite probability in the inclusive 0.0–1.0 range and a response conforming to `RiskResponse`. | API behavior is tested with a deterministic fake classifier; a real packaged-model inference test is not part of the unit suite. A manual API smoke check returned a valid response, subject to model-version compatibility warning. |
| BE-04 | K-Means anomaly detection | Exercise a point in a suspicious cluster, a point outside the learned distance threshold, and an ordinary point. | Set the anomaly flag for either suspicious condition; raise its score to at least 0.9; ensure an unflagged point is not flagged by those rules. | API tests with deterministic model doubles passed for suspicious-cluster and distance-outlier behavior. The API response does not expose a separate anomaly flag. |
| BE-05 | Risk-category mapping and business rule | Test scores just below, equal to, and just above `0.33` and `0.66`, with and without anomaly flags; test scores `0.499` and `0.50`. | Apply the category boundaries consistently and require `approved: false` at `0.50` or above or with an anomaly. | Passed: 18 backend tests cover category boundaries, 0.499/0.50 approval, suspicious clusters, and distance outliers. |
| BE-06 | Model availability and inference errors | Start the API without model artifacts, then exercise a controlled inference exception. | Return HTTP 503 when models are unavailable and HTTP 500 with the inference-failure detail when inference raises an exception. | The 503 path is covered by a passing unit test. The 500 inference-exception path remains untested. |
| BE-07 | ECDSA signing and verification | Sign an assessment payload, verify the expected signer and payload, mutate the payload, and replay a signature/nonce. | Accept only a valid, authorized, fresh signature; reject tampering and replay. | Not implemented: no `signer.py`, signing endpoint, nonce store, or signature verification service was found. |
| BE-08 | Training and model evaluation | Run `backend/train_model.py` using its fixed seed and synthetic data generation. | Train on the 80/20 stratified split, print ROC-AUC and anomaly diagnostics, and write the two model artifacts. | Passed in the synthetic-data run: hold-out ROC-AUC was 0.728; suspicious cluster `[2]`; the distance threshold was 1.950. This metric is for synthetic data and is not a real-world performance claim. |
| BE-09 | Response-time target | Send representative requests to `POST /predict-risk` with both models loaded and measure elapsed time. | Each measured request must satisfy the project target of under two seconds; report dataset, hardware, sample count, and percentile or summary method. | Not measured. Insert benchmark results after running; no latency figure is available in the workspace evidence. |

The current API route is `POST /predict-risk`, not `/api/v1/predict-risk`. It returns `risk_score`, `approved`, and `risk_category`. There is no `BEHAVIORAL_AUDIT_LOG` or `LOAN_APPLICATION` persistence in the inspected code, and a high-risk response is represented in the response body rather than returned as an HTTP 400 rejection.

### 5.2.3 Frontend utilities and hooks

The current frontend consists of the default Vite React starter application. `frontend/src/App.jsx` contains a local counter and starter links; no wallet context, loan-application form, API client usage, contract interaction, or lifecycle hook was found. As a result, the following are recommended tests for the future FundiFi interface, not tests of existing behavior.

| Test ID | Module / Component | Scenario / Input Condition | Expected Behaviour | Actual Result / Status |
|---|---|---|---|---|
| FE-01 | Wallet and chain utilities | No injected wallet; wallet request rejected; unsupported chain; account or chain changes while viewing a loan. | Explain the issue, prevent unauthorized transactions, and update the displayed account/network state. | Not implemented; no wallet utilities or hooks found. |
| FE-02 | Loan-application form | Missing fields, malformed values, amounts at and outside tier limits, and valid application. | Show field-level errors and submit only valid data to the configured API. | Not implemented; no FundiFi form found. |
| FE-03 | Transaction states | User rejects a signature, a transaction remains pending, or a transaction reverts. | Present distinct rejected, pending, and failed states; do not show success before confirmation. | Not implemented; no transaction flow found. |
| FE-04 | Loan state and event synchronization | Receive loan contract events or reload after a confirmed transaction. | Display authoritative contract state and avoid relying on stale optimistic UI state. | Not implemented; no contract reads, event listeners, or FundiFi UI state exist. |

### 5.2.4 Unit-test gaps to address

Remaining unit-test priorities are the uncovered contract boundaries and repeated/overpayment/default authorization cases; backend inference-exception handling and real packaged-model compatibility; and frontend wallet, validation, transaction, and error-state tests after those components are implemented. Tests for `fundPool`, installment repayments, `claimYield`, `claimRefund`, signature nonces, and a factory should be added only if those features are implemented and approved as part of the system scope.

## 5.3 Integration and End-to-End (E2E) Testing

Integration testing is critical for a hybrid off-chain/on-chain application because each component has different sources of truth and failure modes. The backend can assess risk but cannot establish contract state; the smart contract can enforce financial transitions but does not store raw application details; and the frontend must show confirmed API and chain outcomes without implying that an unconfirmed transaction succeeded. Tests must therefore validate both successful hand-offs and safe failure behavior, including the preservation of off-chain records when a request is rejected.

### 5.3.1 Workflow coverage

The requested target flow—borrower application → FastAPI `/api/v1/predict-risk` → PostgreSQL (`BEHAVIORAL_AUDIT_LOG` / `LOAN_APPLICATION`) → ECDSA signature → `LoanMarketplace.createLoan()` → `/api/v1/link-tx`—is not implemented in the current source. The implemented API uses `/predict-risk`; it performs inference and returns a response but does not persist application/audit records or issue a signature. The contract exposes `requestLoan`, `submitRiskAssessment`, and `fundLoan`, not `LoanMarketplace.createLoan`. No `/api/v1/link-tx` route is present.

Likewise, the requested high-risk path of HTTP 400 plus audit-log persistence is not current behavior. `predict_risk` returns HTTP 200 with `approved: false` when the category is `HIGH` or an anomaly is flagged, assuming inference succeeds. No audit persistence is implemented. These are architectural and behavioral gaps, not completed integration results.

| Test ID | Integrated workflow | Scenario / Dependencies | Expected Behaviour | Actual Result / Status |
|---|---|---|---|---|
| IE-01 | Borrower application → risk API → persistence → signature → loan creation → transaction linking | Submit a valid application; exercise API validation/inference, database writes, signing, wallet submission, and transaction-linking route. Requires a running API, database, signer configuration, local or test-chain RPC, and wallet/browser automation. | Persist the application and audit record off-chain; return a validated risk result; sign only the approved payload; create the loan through the contract; link the confirmed transaction without placing raw PII on-chain. | Not implemented end-to-end. API inference exists, but database persistence, signer, `LoanMarketplace`, API versioned route, link route, and frontend integration are absent. |
| IE-02 | High-risk/anomaly rejection | Submit a valid request that deterministically triggers `HIGH` risk or a K-Means anomaly. | Under the requested target behavior, reject with HTTP 400, persist an audit record, and do not create an on-chain listing. | Not implemented as specified. Current API returns a response body with `approved: false` and normally HTTP 200; no audit store or listing integration exists. |
| IE-03 | Oracle assessment hand-off | Create a requested loan, submit a risk assessment using an account with `RISK_ORACLE_ROLE`, then attempt funding. | The API-to-oracle bridge should submit only an authorized assessment and a non-PII `riskHash`; funding should remain blocked until the assessment is recorded. | Contract-level unit coverage passed, but no backend signer or API-to-chain bridge exists for end-to-end execution. |
| IE-04 | Lender funding and borrower repayment | Lender funds the loan; borrower repays the exact amount due. | Current contract behavior is single-lender, exact-principal `fundLoan`, immediate principal transfer, then one full `repayLoan` payment of principal plus calculated interest; corresponding events and states should be reflected accurately. | The contract happy-path test passes locally. No UI event synchronization exists. |
| IE-05 | Pool completion, installments, yield/refund claims | Multiple lenders contribute; borrower repays by installments; lenders claim yield or refund after expiry. | If implemented, complete funding should activate the escrow, installments should update balances, and lender claims should be pro-rata and state/expiry controlled. | Not implemented. The current contract has no pool completion, installments, yield claims, expiry refunds, or `Cancelled` state. |
| IE-06 | Contract events → frontend status | Emit `LoanRequested`, `RiskAssessed`, `LoanFunded`, `LoanRepaid`, or `LoanDefaulted`; observe UI and reload behavior. | UI should reconcile against confirmed contract events and show the current authoritative state after reload. | Contract events exist, but no frontend contract connection or event subscription exists. |
| IE-07 | Service and dependency failure handling | Models unavailable, API unreachable, RPC unavailable, wallet rejection, database failure, or transaction revert. | Show the specific failure without fabricating a score or success; retain consistency and avoid duplicate submissions on retry. | API has 503 for unloaded models and 500 for inference errors. The remaining integrations and frontend feedback behavior are not implemented or tested. |

### 5.3.2 Environment dependencies and recommended collection

The current contract tests use a local Hardhat network and do not require live RPC, PostgreSQL, or a wallet extension. For future integrated tests, a local development chain is preferable for deterministic state and timestamp control; a test wallet or browser wallet automation is needed for transaction authorization. A database-backed workflow requires a configured test database and isolated test records. No such database environment or setup instructions are currently included in the repository. Live public RPC and real user wallets should not be required for routine automated tests.

Record actual API status codes, database writes, emitted event arguments, chain-state changes, and measured request durations only after those integration tests run. Tests should also prove that personal application attributes remain off-chain and that only the minimum non-sensitive loan data and cryptographic commitment are submitted to the contract.

## 5.4 User Acceptance Testing (UAT)

UAT should confirm that the intended users can understand and safely complete their key tasks, rather than only confirming that individual functions execute. For FundiFi, evaluation should focus on a borrower’s understanding of the risk result and wallet transaction; a retail lender’s understanding of loan terms, funding, and repayment status; and an administrator’s ability to operate privileged controls with appropriate feedback. UAT must not imply that a risk score guarantees creditworthiness or repayment.

No FundiFi user interface, UAT protocol, participant feedback, or acceptance decision was found in the current workspace. The following scenarios are a proposed evaluation plan. The user feedback/status column is deliberately unpopulated with fabricated observations.

| UAT ID | User Role | User Goal / Scenario | Acceptance Criteria | User Feedback / Status |
|---|---|---|---|---|
| UAT-01 | Borrower | Submit an application with valid loan details and receive an understandable risk outcome. | Form validation identifies missing/invalid inputs; the risk result and its limitations are clearly explained; no unsupported promise of approval is shown. | Not conducted; FundiFi application and results UI are not implemented. |
| UAT-02 | Borrower | Connect MetaMask and authorize an on-chain loan request or assessment-related transaction. | The interface identifies the wallet and network, explains the requested transaction, distinguishes pending/confirmed/rejected outcomes, and never reports a rejected transaction as successful. | Not conducted; no MetaMask flow exists. |
| UAT-03 | Borrower | Encounter a high-risk/anomaly result or unavailable risk service. | The interface explains the decision or service failure in actionable language and offers a safe retry path where appropriate; it does not submit a loan listing after rejection. | Not conducted; no FundiFi UI, audit persistence, or specified rejection integration exists. |
| UAT-04 | Retail Lender | Review a loan’s non-sensitive terms and fund it. | The lender can understand principal, rate, duration, and expected repayment; transaction value is clear; funding and confirmation status match contract state. | Not conducted; no lender dashboard or contract interaction exists. |
| UAT-05 | Retail Lender | Follow a funded loan through repayment or default. | State labels and events are explained accurately; the interface does not claim installment repayment, yield claiming, or refund availability unless implemented by the contract. | Not conducted; no lender dashboard exists; current contract supports full repayment and manager-triggered default only. |
| UAT-06 | Administrator / authorized role holder | Pause operation, resume it, submit an oracle assessment, or mark an overdue loan defaulted. | Role restrictions and irreversible/financial effects are clear; unauthorized operations fail with understandable feedback; default is unavailable before the contract duration elapses. | Not conducted; role methods exist in the contract but no administrative interface or UAT evidence exists. |

### 5.4.1 Usability findings, limitations, and future improvements

There are no observed usability findings because the current frontend remains the Vite starter template. The absence of a borrower form, lender dashboard, wallet connection, risk explanation, transaction feedback, and administrator interface prevents meaningful usability evaluation. No accessibility review, participant sample, task-completion timing, or user satisfaction measure is available.

Before UAT, implement the intended UI and define a protocol containing participant roles, task scripts, success criteria, consent/privacy safeguards, and a method for recording issues. Explain model outputs as advisory risk estimates, distinguish model probability from contract approval, and present wallet/network/API failures in plain language. The implemented `0.50` approval threshold should be clearly described separately from the `0.33`/`0.66` category bands.

## 5.5 Chapter Summary

The repository provides an initial smart-contract implementation, a FastAPI risk endpoint and synthetic model-training pipeline, and a starter React application. Eleven Hardhat/Mocha tests and eighteen FastAPI/Pytest tests pass after dependencies were restored. The frontend lint check and production build pass. The synthetic training run reported a hold-out ROC-AUC of 0.728. No database layer, ECDSA signing service, marketplace factory, pool-based lending functions, frontend unit-test suite, integrated transaction workflow, or UAT evidence were found.

Accordingly, the available evidence supports a limited account of implemented behavior, not a claim that the full FundiFi platform has passed security, reliability, performance, or usability evaluation. Completing the remaining unit coverage, implementing and testing the agreed integration workflows, collecting API latency benchmarks, and conducting documented borrower/lender/administrator UAT are necessary before drawing broader conclusions.
