# FundiFi: UAT for the Current Prototype

## 1. Purpose and limitations

This form evaluates the **currently available risk API**, using FastAPI's interactive documentation. A participant can enter example applications, observe results, and give feedback. A facilitator can separately demonstrate the existing smart-contract tests. Use the actual build, actual observations and feedback from consenting participants; this form contains no completed UAT results.

The API documentation is a technical testing interface, **not the intended borrower or lender application**. Feedback on it is useful for this prototype, but does not establish that the eventual FundiFi interface is usable or that an end-to-end lending transaction works. Borrower and retail-lender participants may need a facilitator to explain the technical interface; record all assistance.

**What exists:** `POST /predict-risk`, `GET /health`, synthetic trained model artifacts, and the `P2PLendingEscrow` smart contract. The contract supports a single lender funding the exact principal, full repayment and manager-triggered default. There is no API-to-contract integration in this workspace.

**Not covered by this UAT:** MetaMask integration, a loan-application UI, a marketplace or lender dashboard, PostgreSQL records, ECDSA signing, fractional funding, installments, yield/refund claims and automated transaction synchronization. Do not mark those features passed because an API request or contract test passed.

## 2. Facilitator setup

Perform setup before the participant arrives, using a local computer and fictional data only. Do not use real identity details, private keys, seed phrases or money.

1. From the repository root in PowerShell, create a Python environment if one does not already exist. Install the project dependencies:

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   ```

   If a suitable environment already exists, use its Python interpreter instead. Do not overwrite or retrain existing model files merely to run the UAT.

2. Start the API from the repository root:

   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
   ```

3. Open `http://127.0.0.1:8000/docs` in a browser. Expand **GET /health**, select **Try it out**, then **Execute**. Record the response. A status of `200` with `"models_loaded": true` is required for the risk-scoring tasks. Leave the API terminal open throughout the session.
4. If the port is occupied, the server cannot start, the models are unavailable, or loading/inference fails, record the error and mark affected tasks **Blocked**. Consult `docs/backend/overview.md`. Model artifacts must be trusted and compatible with the installed XGBoost and scikit-learn versions; do not silently replace them or treat a warning as proof that results are reliable.
5. To stop the API after testing, press **Ctrl+C** in the terminal running it.

### How to make a request in the browser

1. Expand **POST /predict-risk** in the API documentation.
2. Select **Try it out** and replace the example request body with the specified JSON.
3. Select **Execute**. Read the **Server response** HTTP code and response body.
4. Record what actually appears. Return to the request body and change only the field stated in each subsequent task.

### Base test request

Use this fictional request, not a participant's real information:

```json
{
  "wallet_address": "0x1111111111111111111111111111111111111111",
  "requested_amount": 1000,
  "borrow_frequency": 1,
  "repayment_velocity": 0.9
}
```

`borrow_frequency` is a supplied numeric feature and `repayment_velocity` is a supplied value between 0 and 1; the current API does not retrieve the participant's history from a database.

## 3. Participant and session record

| Field | Entry |
|---|---|
| Session ID | |
| Date and time | |
| Participant code (no full name or identity number) | |
| Role | ☐ Borrower ☐ Retail lender ☐ Technical/administrative evaluator ☐ Other: |
| Evaluator | |
| Build / commit and model artifact version, if known | |
| Browser, device and Python environment | |
| Health response and model-load status | |
| Participant agreement recorded | ☐ Yes ☐ No |
| Assistance and deviations from procedure | |

### Recording rules

For each applicable task, select **Pass** only if the stated expected result was observed; select **Fail** if an attempted test does not meet it; select **Blocked** if a dependency or environment prevents the task; select **Not attempted** if it was not run. Record the actual HTTP code, relevant output and participant feedback. Do not record a numerical risk score until it has actually appeared.

## 4. Current-build risk API tasks

### UAT-C01: Confirm API availability

**Participant action:** In `/docs`, run **GET /health**.

**Expected:** HTTP `200`; response contains `"status": "ok"` and `"models_loaded": true`. If models are not loaded, record the response and mark scoring tasks blocked.

Outcome: ☐ Pass ☐ Fail ☐ Blocked ☐ Not attempted  
Actual response / notes: ___________________________________________________

### UAT-C02: Submit a valid example application

**Participant action:** Submit the base request to **POST /predict-risk**.

**Expected:** HTTP `200`; the response contains a `risk_score` from 0.0 to 1.0, an `approved` Boolean, and `risk_category` of `LOW`, `MEDIUM` or `HIGH`. The exact score depends on the loaded models; do not assume an approval outcome in advance. The returned score is rounded, so a displayed value close to a threshold may not reveal the unrounded value used for the decision.

Outcome: ☐ Pass ☐ Fail ☐ Blocked ☐ Not attempted  
Actual HTTP code: ______ Score: ______ Category: ______ Approved: ______  
Participant's interpretation / questions: __________________________________

### UAT-C03: Reject an amount below the API minimum

**Participant action:** Copy the base request and set `"requested_amount": 499`.

**Expected:** HTTP `422` with a validation error identifying `requested_amount`; no risk decision is returned.

Outcome: ☐ Pass ☐ Fail ☐ Blocked ☐ Not attempted  
Actual HTTP code / feedback: _______________________________________________

### UAT-C04: Reject an amount above the API maximum

**Participant action:** Copy the base request and set `"requested_amount": 15001`.

**Expected:** HTTP `422` with a validation error identifying `requested_amount`; no risk decision is returned.

Outcome: ☐ Pass ☐ Fail ☐ Blocked ☐ Not attempted  
Actual HTTP code / feedback: _______________________________________________

### UAT-C05: Accept the API's amount endpoints

**Participant action:** Submit the base request twice: first with `"requested_amount": 500`, then with `"requested_amount": 15000`.

**Expected:** Both requests pass amount validation and, when inference is available, return HTTP `200` with the response fields in UAT-C02. They may receive different risk decisions. These are **API range checks**, not tests of contract tier selection or loan approval.

Outcome: ☐ Pass ☐ Fail ☐ Blocked ☐ Not attempted  
Actual HTTP codes: RM 500 ______ ; RM 15,000 ______  
Notes: ____________________________________________________________________

### UAT-C06: Reject an invalid wallet format

**Participant action:** Copy the base request and set `"wallet_address": "invalid"`.

**Expected:** HTTP `422` with a validation error identifying `wallet_address`; no risk decision is returned. Format validation does not prove that the user owns a wallet.

Outcome: ☐ Pass ☐ Fail ☐ Blocked ☐ Not attempted  
Actual HTTP code / feedback: _______________________________________________

### UAT-C07: Reject an invalid behavioral value

**Participant action:** Copy the base request and set `"repayment_velocity": 1.1`.

**Expected:** HTTP `422` with a validation error identifying `repayment_velocity`; no risk decision is returned.

Outcome: ☐ Pass ☐ Fail ☐ Blocked ☐ Not attempted  
Actual HTTP code / feedback: _______________________________________________

### UAT-C08: Explore a higher-risk example

**Participant action:** Copy the base request and set `"requested_amount": 14000`, `"borrow_frequency": 20` and `"repayment_velocity": 0.0`. Submit it and discuss the result.

**Expected:** If inference is available, HTTP `200` with the response fields in UAT-C02. For the current artifact this input may be flagged and returned as `HIGH` with `approved: false`; **the exact outcome depends on the saved model and is not guaranteed**. The API does not expose a separate anomaly flag or explanation. Record the actual result and participant's interpretation. Do not label the participant or hypothetical applicant as fraudulent.

Outcome: ☐ Pass ☐ Fail ☐ Blocked ☐ Not attempted  
Actual HTTP code: ______ Score: ______ Category: ______ Approved: ______  
Participant's interpretation / questions: __________________________________

## 5. Facilitated contract demonstration (optional)

This is a **technical demonstration**, not an interactive borrower/lender UAT or proof of a complete application. With local Node.js dependencies installed, the facilitator can run from the repository root:

```powershell
npm ci
npx hardhat test
```

The automated local tests exercise the currently implemented contract, including request/risk assessment/funding/full repayment and selected validation and default cases. Record the command, output and build version; do not use prior pass counts as the result of a new session. A participant may observe and ask questions, but observation of test output does not establish usability of a wallet or dashboard.

Demonstration: ☐ Completed ☐ Blocked ☐ Not attempted  
Actual command result / build: _____________________________________________  
Participant questions / assistance: ________________________________________

## 6. Participant feedback

These questions concern the **API documentation or facilitated demonstration actually seen**, not an unimplemented product interface.

**Ease of completing the API tasks:** ☐ 1 Very difficult ☐ 2 ☐ 3 ☐ 4 ☐ 5 Very easy ☐ Not applicable

**Confidence interpreting the result:** ☐ 1 Not confident ☐ 2 ☐ 3 ☐ 4 ☐ 5 Very confident ☐ Not applicable

1. Which action was easiest? ________________________________________________
2. Which field, error message or result was confusing? ______________________
3. What explanation would help you understand the risk result? ______________
4. Were you able to tell what action to take after an error? _________________
5. What assistance did you need? ___________________________________________
6. What would you expect a future borrower or lender screen to show? ________
7. Additional comments: ___________________________________________________

## 7. Issue and outcome record

Repeat this table for each issue actually observed.

| Field | Entry |
|---|---|
| Issue ID / related UAT task | |
| Participant's words or observed behavior | |
| Expected / actual result | |
| Severity | ☐ Critical ☐ High ☐ Medium ☐ Low |
| Reproducible? | ☐ Yes ☐ No ☐ Not checked |
| Suggested improvement | |
| Follow-up status / owner | |

| Session summary | Actual result |
|---|---|
| Tasks passed / failed / blocked / not attempted | |
| Important issues | |
| Participant assessment of **tested API prototype only** | ☐ Accept ☐ Accept with changes ☐ Reject ☐ Insufficient evidence |
| Evaluator recommendation | ☐ Continue testing ☐ Fix and retest ☐ Insufficient evidence |
| Reason and limitations | |
| Participant code / date | |
| Evaluator / date | |

Any acceptance applies only to the tested scope and the participant's stated criteria. It is not approval of the whole FundiFi platform, a security certification, or evidence of real-world model performance.

## 8. Plan for broader end-user UAT

To test the user journeys described in Chapter 4 rather than the technical API interface, the implementation needs further work:

1. **Borrower risk screen:** Build a form that calls `/predict-risk`, displays the score, category and decision, and handles validation and service failures. Test with actual participants, including the distinction between risk categories and the approval threshold.
2. **Wallet and contract interaction:** Add non-custodial wallet connection, network checks, loan request, funding and repayment flows against a local test chain. Present pending, rejected, confirmed and failed transactions; verify displayed state against the contract. The current contract is single-lender and accepts full repayment only.
3. **Risk-to-chain integration:** Design and implement an authorized, secure process for associating an off-chain assessment with `submitRiskAssessment`; define how the risk hash is made and verified. Do not assume the API currently enforces its approval decision on-chain.
4. **Administrative operation and data:** Define authorized role workflows and, if required, implement persistence and audit records with appropriate privacy controls. Exercise unauthorized and failed operations.
5. **Additional Chapter 4 features:** Agree requirements before implementing a marketplace factory, ECDSA attestations and replay protection, fractional pools, installments, claims or grace-period/default recovery. Add contract and integration tests for each agreed feature before including it in UAT.
6. **Run real UAT:** Recruit consenting borrower, lender and administrator participants, use the implemented build and test-only data, record observed results, fix material issues and retest. Report limitations and outcomes without using simulated answers as evidence.

The API currently produces an advisory decision; `P2PLendingEscrow` requires an authorized risk assessment before funding but does not itself enforce the API's `0.50` rejection threshold. Integration and its business rules need an explicit design before the system can be assessed as an end-to-end loan-approval workflow.
