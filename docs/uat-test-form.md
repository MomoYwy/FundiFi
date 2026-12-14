# FundiFi User Acceptance Testing (UAT) Pack

> To test the API that exists today, use [UAT for the Current Prototype](uat-current-prototype.md). The broader scenarios below mainly describe future end-user workflows.

## 1. Purpose and scope

This pack provides a repeatable form for evaluating the usability and user-facing behavior of FundiFi. It is intended for borrower, retail lender, and administrator/authorized-role-holder participants. Complete one test record per participant and record observations only from the session being conducted.

### Current prototype boundary

Use the status **Not testable in current build** for any scenario requiring a feature that is not implemented. Do not treat a design, screenshot, mock-up, API response, or smart-contract unit test as proof that an end-to-end user workflow works.

The current implementation contains:

- `P2PLendingEscrow`, a single-lender contract with `Requested`, `Active`, `Repaid`, and `Defaulted` states. It supports risk-oracle assessment, exact-principal funding by one lender, full repayment, pause/unpause, and manager-triggered default after the loan duration.
- A FastAPI `POST /predict-risk` endpoint. Risk categories use boundaries at `0.33` and `0.66`; the separate approval threshold is `0.50`. The endpoint returns the risk result as JSON and currently returns HTTP 200 for a risk rejection (`approved: false`).
- A React/Vite starter frontend. The FundiFi wallet connection, borrower and lender screens, administrator interface, and frontend API/contract workflows are not implemented.

The current build does not provide PostgreSQL persistence, an ECDSA signing service, a `LoanMarketplace` factory, fractional pool funding, installment repayment, lender yield/refund claims, or MetaMask integration. Scenarios that rely on these features are marked accordingly. This pack does not claim regulatory compliance or security certification.

## 2. UAT session instructions

1. Assign a session ID and record the build/version and environment before testing.
2. Obtain the participant's informed agreement to take part. Do not record names, MyKad details, private keys, seed phrases, or other unnecessary personal information in this form.
3. Give the participant the scenario and acceptance criteria, but do not coach them through the task unless assistance is part of the planned test. Record assistance provided.
4. For each task, record the observed outcome as **Pass**, **Fail**, **Blocked**, or **Not testable in current build**. Add brief evidence or notes. Do not mark a feature as passed based only on explanation or expected behavior.
5. After each task, ask the participant to rate ease and confidence using the scales below, then invite comments.
6. Log every issue in Section 6 and assign a severity. Separate participant observations from the evaluator's interpretation.
7. Summarize the result and obtain participant/evaluator sign-off in Section 7.

### Outcome and rating scales

**Task outcome**

- **Pass** — participant completed the task and all stated acceptance criteria were observed.
- **Fail** — task was attempted, but one or more acceptance criteria were not met.
- **Blocked** — testing could not proceed due to an environment, account, dependency, or setup issue.
- **Not testable in current build** — required product functionality is not implemented.

**Ease rating:** 1 = Very difficult; 2 = Difficult; 3 = Neither easy nor difficult; 4 = Easy; 5 = Very easy.

**Confidence rating:** 1 = Not confident; 2 = Slightly confident; 3 = Moderately confident; 4 = Confident; 5 = Very confident.

**Issue severity:** Critical = prevents safe use or risks financial/privacy harm; High = blocks a key task; Medium = causes significant confusion or workaround; Low = minor usability or presentation issue.

## 3. Participant and session record

| Field | Record |
|---|---|
| UAT session ID | |
| Date and time | |
| Build/version or commit | |
| Test environment (browser/device/network) | |
| Evaluator | |
| Participant code (do not enter full name) | |
| Participant role | ☐ Borrower ☐ Retail lender ☐ Administrator/authorized role holder ☐ Other: |
| Relevant experience | ☐ New to blockchain ☐ Some blockchain experience ☐ Experienced; notes: |
| Agreement to participate recorded | ☐ Yes ☐ No |
| Recording/observation consent, if applicable | ☐ Yes ☐ No ☐ Not applicable |
| Assistance or deviations from script | |

### Environment checklist

| Check | Status / notes |
|---|---|
| Intended application build is available | ☐ Yes ☐ No |
| FundiFi frontend is implemented for this test | ☐ Yes ☐ No |
| API is available, if required | ☐ Yes ☐ No ☐ Not applicable |
| Local/test blockchain is available, if required | ☐ Yes ☐ No ☐ Not applicable |
| Test wallet/account is available, if required | ☐ Yes ☐ No ☐ Not applicable |
| Test data contains no real personal information | ☐ Yes ☐ No |

If the FundiFi frontend is not implemented, mark dependent UI tasks **Not testable in current build**. Do not ask participants to connect a real wallet or submit real funds for this prototype UAT.

## 4. Borrower UAT form

Complete this section with a borrower-role participant. Scenarios requiring the future FundiFi UI are retained for later testing and must be marked **Not testable in current build** until that UI exists.

| UAT ID | Task and participant prompt | Acceptance criteria | Current availability | Outcome |
|---|---|---|---|---|
| B-01 | **Understand the risk result.** Show the participant a test application result and ask: “In your own words, what does this result tell you, and what would you do next?” | Participant can distinguish a risk score/category from a guarantee of loan approval or repayment. The category labels and next step are understandable. Evaluator records any ambiguity without coaching. | API provides `risk_score`, `approved`, `risk_category`; no FundiFi results UI or explanations are implemented. Use a clearly identified test display only; otherwise mark not testable. | ☐ Pass ☐ Fail ☐ Blocked ☐ Not testable |
| B-02 | **Submit a loan application.** Ask the participant to enter a requested loan amount and submit it using the application interface. | The interface validates entries, explains errors, and clearly indicates whether a result was received. | Not testable in current build: no FundiFi application form exists. | ☐ Pass ☐ Fail ☐ Blocked ☐ Not testable |
| B-03 | **Interpret an elevated-risk result.** Present an approved test case at or above the 0.50 rejection threshold, or with an anomaly flag, and ask what the result means. | Participant understands that approval is false at score ≥ 0.50 or when an anomaly is flagged; category bands are separately LOW (<0.33), MEDIUM (0.33 to <0.66), and HIGH (≥0.66). Rejection is not described as proof of fraud. | Backend rule exists; no user-facing explanation/remediation UI. A controlled test display/API demonstration may assess comprehension only, not UI acceptance. | ☐ Pass ☐ Fail ☐ Blocked ☐ Not testable |
| B-04 | **Handle a service or input error.** Present an invalid application or unavailable risk service and ask the participant to recover. | Error is understandable, distinguishes invalid input from service failure, and does not display a fabricated result or success state. | API validation and model-unavailable responses exist; FundiFi UI fallback and recovery are not implemented. | ☐ Pass ☐ Fail ☐ Blocked ☐ Not testable |
| B-05 | **Review wallet-signing flow.** Ask participant to connect a test wallet and authorize a loan transaction. | Wallet/network are clear; transaction purpose and value are understandable; rejected, pending, confirmed, and failed states are distinct. | Not testable in current build: no MetaMask or contract frontend integration exists. Do not use a real wallet or funds. | ☐ Pass ☐ Fail ☐ Blocked ☐ Not testable |
| B-06 | **Review privacy information.** Ask participant what information they believe is public on-chain and what remains off-chain. | Participant can identify that raw personal information must not be submitted on-chain and can find the privacy explanation. | Design requirement only; no FundiFi UI or PostgreSQL privacy implementation exists to evaluate. | ☐ Pass ☐ Fail ☐ Blocked ☐ Not testable |

Participant's most confusing result or term:

____________________________________________________________________________

What additional explanation or action would have helped?

____________________________________________________________________________

## 5. Retail lender and administrator UAT forms

### 5.1 Retail lender

| UAT ID | Task and participant prompt | Acceptance criteria | Current availability | Outcome |
|---|---|---|---|---|
| L-01 | **Review a loan before funding.** Ask: “What are the principal, interest rate, duration, and expected repayment?” | Participant can find and correctly explain the terms before authorizing a transaction. No unsupported yield or guarantee is implied. | Not testable in current build: no marketplace/lender UI exists. Current contract uses a single lender and exact-principal funding. | ☐ Pass ☐ Fail ☐ Blocked ☐ Not testable |
| L-02 | **Fund a loan using a test account.** Ask participant to review the transaction and fund a test loan. | Amount and recipient/loan are clear; under/overpayment and self-funding are prevented or explained; confirmation is not shown before transaction success. | Contract-level `fundLoan` exists; no frontend integration. Unit tests are not a substitute for this UAT task. | ☐ Pass ☐ Fail ☐ Blocked ☐ Not testable |
| L-03 | **Check funding and repayment status.** Ask participant to identify whether the loan is requested, active, repaid, or defaulted. | Displayed state matches contract state and its meaning is clear. | Contract states/events exist; no lender dashboard or event synchronization exists. | ☐ Pass ☐ Fail ☐ Blocked ☐ Not testable |
| L-04 | **Review expected lender claims.** Ask how the lender receives principal and interest after repayment or expiry. | Interface does not claim pro-rata yield, installment, or expiry refund functionality unless implemented and supported by the deployed contract. | Not testable; current contract has no `claimYield`, `claimRefund`, fractional pool, or installment functions. | ☐ Pass ☐ Fail ☐ Blocked ☐ Not testable |

Participant's concerns about loan terms, funding, or transaction confirmation:

____________________________________________________________________________

### 5.2 Administrator / authorized role holder

| UAT ID | Task and participant prompt | Acceptance criteria | Current availability | Outcome |
|---|---|---|---|---|
| A-01 | **Pause and resume lending.** Ask the authorized participant to pause and unpause using a test deployment. | Only an authorized role can perform the operation; the interface explains the effect and confirms the observed result. | Contract methods exist; no administrator UI exists. | ☐ Pass ☐ Fail ☐ Blocked ☐ Not testable |
| A-02 | **Submit an oracle risk assessment.** Ask the participant to submit a risk assessment to a requested loan in a test deployment. | Unauthorized submission is prevented; accepted score is within 0.0–1.0; duplicate assessment is clearly rejected. | Contract role-gated method exists; no signer service/admin UI integration exists. | ☐ Pass ☐ Fail ☐ Blocked ☐ Not testable |
| A-03 | **Mark an overdue loan defaulted.** Ask the participant to default a loan before and after the contractual duration. | Early default is rejected; after duration, authorized manager can change Active to Defaulted. The interface explains that current contract has no separate 30-day grace period or collateral recovery. | Contract `markDefaulted` exists; no administrator UI. Current implementation has no 30-day grace-period or collateral slash behavior. | ☐ Pass ☐ Fail ☐ Blocked ☐ Not testable |
| A-04 | **Review audit and application records.** Ask the administrator to locate an application and its audit trail. | Authorized users can access only permitted records and can reconcile application and transaction data without exposing unnecessary PII. | Not testable: PostgreSQL schema, audit-log persistence, and administrator interface are absent. | ☐ Pass ☐ Fail ☐ Blocked ☐ Not testable |

Participant's concerns about permissions, operational feedback, or missing controls:

____________________________________________________________________________

## 6. Usability ratings and issue log

Complete one row per task that was attempted or demonstrated. Leave outcome as not testable where applicable; do not score absent features as usability failures.

| UAT ID | Ease (1–5) | Confidence (1–5) | Unassisted completion? | Participant comment / observed behavior |
|---|---:|---:|---|---|
| | | | ☐ Yes ☐ No | |
| | | | ☐ Yes ☐ No | |
| | | | ☐ Yes ☐ No | |
| | | | ☐ Yes ☐ No | |
| | | | ☐ Yes ☐ No | |

### Issue record

| Field | Entry |
|---|---|
| Issue ID | |
| Related UAT ID | |
| Participant's words / observed behavior | |
| Expected behavior | |
| Actual behavior | |
| Severity | ☐ Critical ☐ High ☐ Medium ☐ Low |
| Reproducible? | ☐ Yes ☐ No ☐ Not checked |
| Suggested improvement (optional) | |
| Follow-up owner/status | |

Duplicate the issue record for each additional issue.

### Overall usability feedback

1. Which task was easiest, and why?

   ________________________________________________________________________

2. Which task or explanation was most difficult to understand?

   ________________________________________________________________________

3. Were status messages and errors clear enough to decide what to do next?

   ☐ Yes ☐ Partly ☐ No — comments: _________________________________________

4. Was text readable and information organized clearly on the tested device?

   ☐ Yes ☐ Partly ☐ No — comments: _________________________________________

5. Did any screen, message, or task create concern about privacy, money, or wallet security?

   ☐ No ☐ Yes — describe without including secrets or personal data: ___________

   ________________________________________________________________________

6. What is the single most important improvement?

   ________________________________________________________________________

## 7. Session summary and acceptance

| Summary item | Record |
|---|---|
| Tasks passed | |
| Tasks failed | |
| Tasks blocked | |
| Tasks not testable in current build | |
| Critical/high issues requiring resolution | |
| Overall participant assessment | ☐ Accept ☐ Accept with changes ☐ Reject ☐ Insufficient evidence |
| Evaluator recommendation | ☐ Proceed to next UAT round ☐ Fix issues and retest ☐ Not ready for UAT |
| Rationale / conditions | |

**Participant confirmation:** I have provided feedback based on the tasks I was asked to perform. This confirmation does not mean that I approve a loan, authorize a financial transaction, or certify the system's security or regulatory compliance.

| Sign-off | Name/code and date |
|---|---|
| Participant | |
| Evaluator | |
| Project representative (if applicable) | |

## 8. UAT reporting guidance

When summarizing completed sessions, report the number of participants and tasks actually completed, outcomes by task, issues by severity, and representative feedback with participant identifiers removed. Distinguish failures in implemented functionality from tasks that were not testable because the required feature is absent. Do not present proposed scenarios, synthetic model metrics, unit-test results, or a demonstration as completed UAT evidence.
