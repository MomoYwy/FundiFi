# FundiFi UAT: Simulated Answers for the Current Prototype

> **SIMULATED EXAMPLES — NOT REAL UAT RESULTS.** The three participants, session details, responses, ratings, issue records and outcomes below are fictional. They demonstrate how the [current-prototype UAT form](uat-current-prototype.md) could be completed; they must not be presented as real participant feedback or evidence that FundiFi has been accepted.

Each example uses the **same UAT-C01–UAT-C08 tasks** in the current-prototype form. The hypothetical sessions use fictional data and the FastAPI `/docs` interface, with facilitator assistance recorded where needed. Example API responses illustrate possible results, not guaranteed model outputs: model artifacts and environments can produce different scores. Real participants must enter the actual response observed during their own session.

The API documentation is a technical interface, not the finished borrower or lender application. These examples do not test MetaMask, loan origination, database synchronization or a complete lending workflow. No real wallet, personal information or funds are used.

## Example 1: Borrower

### Participant and session record

| Field | Fictional example |
|---|---|
| Session ID / participant code | SIM-B01 / B-DEMO-01 |
| Role and experience | Borrower; new to blockchain and APIs |
| Environment | Hypothetical local API documentation in a browser |
| Build, model version and date | Not recorded: this is an illustration, not a session |
| Assistance | Facilitator explains how to open `/docs`, edit the request body and read the response code. |

### API task record

| Task | Simulated response and participant comment | Illustrative outcome |
|---|---|---|
| UAT-C01: Health | HTTP `200`; `status: ok`, `models_loaded: true`. “I can see the service is ready.” | Example pass |
| UAT-C02: Valid request | HTTP `200`; score `0.0013`, category `LOW`, `approved: true`. “The application is approved by the risk check, but I am not sure what the number means.” | Example pass |
| UAT-C03: Amount RM 499 | HTTP `422`; error identifies `requested_amount`. “The amount is below the minimum, but the error looks technical.” | Example pass |
| UAT-C04: Amount RM 15,001 | HTTP `422`; error identifies `requested_amount`. “I need to reduce the amount.” | Example pass |
| UAT-C05: RM 500 and RM 15,000 | HTTP `200` for both. “Both amounts were accepted as inputs; the risk result could still be different.” | Example pass |
| UAT-C06: Invalid wallet | HTTP `422`; error identifies `wallet_address`. “I would need an example of a valid address format.” | Example pass |
| UAT-C07: Invalid repayment velocity | HTTP `422`; error identifies `repayment_velocity`. “I did not know this value needed to be between zero and one.” | Example pass |
| UAT-C08: Higher-risk request | HTTP `200`; score `0.9`, category `HIGH`, `approved: false`. “This request was not approved by the risk check; I would like to know what to do next.” | Example pass |

The C02 and C08 values are example responses only; a different model may return different values. C08 passes the form's response-shape criterion, not a requirement for a particular score or rejection.

### Participant feedback

**Ease:** 2/5. **Confidence interpreting the result:** 3/5.

1. **Easiest action:** “Changing the requested amount after the facilitator showed me where to type.”
2. **Most confusing:** “The wallet-format message and the term `repayment_velocity`.”
3. **Helpful explanation:** “Explain the score, category and decision in ordinary language.”
4. **Action after an error:** “I could identify the field, but I needed help understanding the allowed value.”
5. **Assistance:** “The facilitator showed me how to use the API page and read the HTTP response.”
6. **Future screen:** “A form with examples, clear errors and a next step after the result.”
7. **Additional comment:** “The check is useful for a prototype, but I would not use this technical page on my own.”

### Illustrative issue and assessment

| Field | Fictional example |
|---|---|
| Related task / issue | UAT-C07 / SIM-ISSUE-B01 |
| Participant comment | “I do not know what repayment velocity means.” |
| Expected / illustrative actual | A user understands the required input; the API documentation presents a technical field name that the hypothetical participant needed explained. |
| Example severity / reproducibility | Medium; not actually checked |
| Suggested improvement | Add a plain-language definition and input guidance to a future borrower form. |
| Hypothetical task summary | 8 example passes; 0 example fails, blocked or not attempted. |
| Illustrative participant assessment | **Accept with changes for the API demonstration only.** Clearer explanations are needed; this is not acceptance of the full platform. |
| Evaluator recommendation | Continue testing with actual participants; no actual sign-off was obtained. |

## Example 2: Retail lender

### Participant and session record

| Field | Fictional example |
|---|---|
| Session ID / participant code | SIM-L01 / L-DEMO-01 |
| Role and experience | Retail lender; familiar with online finance, new to APIs |
| Environment | Hypothetical local API documentation in a browser |
| Build, model version and date | Not recorded: this is an illustration, not a session |
| Assistance | Facilitator explains the example application and where to find the response; participant edits the later test inputs. |

### API task record

| Task | Simulated response and participant comment | Illustrative outcome |
|---|---|---|
| UAT-C01: Health | HTTP `200`; `status: ok`, `models_loaded: true`. “The service appears ready for the demonstration.” | Example pass |
| UAT-C02: Valid request | HTTP `200`; score `0.0013`, category `LOW`, `approved: true`. “A low risk result is useful, but it does not guarantee repayment.” | Example pass |
| UAT-C03: Amount RM 499 | HTTP `422`; error identifies `requested_amount`. “The request is below the permitted amount.” | Example pass |
| UAT-C04: Amount RM 15,001 | HTTP `422`; error identifies `requested_amount`. “The maximum appears to be RM 15,000.” | Example pass |
| UAT-C05: RM 500 and RM 15,000 | HTTP `200` for both. “Both boundary amounts were accepted for assessment, not automatically approved as loans.” | Example pass |
| UAT-C06: Invalid wallet | HTTP `422`; error identifies `wallet_address`. “The format was rejected, but that does not verify who owns an address.” | Example pass |
| UAT-C07: Invalid repayment velocity | HTTP `422`; error identifies `repayment_velocity`. “The input needs a defined range.” | Example pass |
| UAT-C08: Higher-risk request | HTTP `200`; score `0.9`, category `HIGH`, `approved: false`. “I would want an explanation of the risk before making a lending decision.” | Example pass |

The displayed scores and decisions are illustrative only and depend on the model used. No loan was funded and no lender dashboard was tested.

### Participant feedback

**Ease:** 3/5. **Confidence interpreting the result:** 3/5.

1. **Easiest action:** “Checking whether an amount outside the range was rejected.”
2. **Most confusing:** “How the risk score relates to the category and approval decision.”
3. **Helpful explanation:** “Show that a score is advisory and does not guarantee repayment.”
4. **Action after an error:** “Yes, once I found the field name in the response.”
5. **Assistance:** “I needed an introduction to the API documentation.”
6. **Future screen:** “Loan terms and a plain-language risk summary, with confirmed transaction status.”
7. **Additional comment:** “The API looks useful for a technical demonstration; I cannot yet evaluate the lending journey.”

### Illustrative issue and assessment

| Field | Fictional example |
|---|---|
| Related task / issue | UAT-C02 / SIM-ISSUE-L01 |
| Participant comment | “I can see `LOW`, but I cannot tell what evidence supports it.” |
| Expected / illustrative actual | The user can understand the meaning and limitations of the result; the API returns a score, category and Boolean without a user-facing explanation. |
| Example severity / reproducibility | Medium; not actually checked |
| Suggested improvement | Present a plain-language explanation and advisory disclaimer in the future lender interface. |
| Hypothetical task summary | 8 example passes; 0 example fails, blocked or not attempted. |
| Illustrative participant assessment | **Accept with changes for the API demonstration only.** It does not demonstrate a complete lender journey. |
| Evaluator recommendation | Continue testing with actual participants; no actual sign-off was obtained. |

## Example 3: Technical / administrative evaluator

### Participant and session record

| Field | Fictional example |
|---|---|
| Session ID / participant code | SIM-A01 / A-DEMO-01 |
| Role and experience | Technical/administrative evaluator; familiar with REST APIs |
| Environment | Hypothetical local API documentation in a browser |
| Build, model version and date | Not recorded: this is an illustration, not a session |
| Assistance | Facilitator provides the fictional test data; participant submits the requests. |

### API task record

| Task | Simulated response and participant comment | Illustrative outcome |
|---|---|---|
| UAT-C01: Health | HTTP `200`; `status: ok`, `models_loaded: true`. “The health endpoint indicates that model entries are loaded.” | Example pass |
| UAT-C02: Valid request | HTTP `200`; score `0.0013`, category `LOW`, `approved: true`. “The response has the expected fields.” | Example pass |
| UAT-C03: Amount RM 499 | HTTP `422`; error identifies `requested_amount`. “The lower out-of-range value is rejected.” | Example pass |
| UAT-C04: Amount RM 15,001 | HTTP `422`; error identifies `requested_amount`. “The upper out-of-range value is rejected.” | Example pass |
| UAT-C05: RM 500 and RM 15,000 | HTTP `200` for both. “The API accepts the inclusive amount boundaries for inference.” | Example pass |
| UAT-C06: Invalid wallet | HTTP `422`; error identifies `wallet_address`. “The pattern is checked; wallet ownership is not established.” | Example pass |
| UAT-C07: Invalid repayment velocity | HTTP `422`; error identifies `repayment_velocity`. “The value exceeds the permitted range.” | Example pass |
| UAT-C08: Higher-risk request | HTTP `200`; score `0.9`, category `HIGH`, `approved: false`. “The decision is returned in the response body; there is no separate anomaly flag.” | Example pass |

These are hypothetical responses, not a recorded execution. The higher-risk result and the exact score depend on the loaded artifacts.

### Participant feedback

**Ease:** 4/5. **Confidence interpreting the result:** 4/5.

1. **Easiest action:** “Submitting the valid and invalid requests through the documented endpoint.”
2. **Most confusing:** “The relationship between category thresholds and the separate approval threshold.”
3. **Helpful explanation:** “Document both sets of thresholds and the limitations of synthetic training data.”
4. **Action after an error:** “Yes; the validation response identifies the affected field.”
5. **Assistance:** “Only the supplied test inputs.”
6. **Future screen:** “A role-appropriate view with clear errors and accurate transaction state.”
7. **Additional comment:** “A successful API response alone does not demonstrate integration with the smart contract.”

### Illustrative issue and assessment

| Field | Fictional example |
|---|---|
| Related task / issue | UAT-C08 / SIM-ISSUE-A01 |
| Participant comment | “The response does not say whether an anomaly influenced the result.” |
| Expected / illustrative actual | An evaluator wants to understand the decision; the current response exposes `risk_score`, `approved` and `risk_category`, but not an anomaly flag. |
| Example severity / reproducibility | Medium; not actually checked |
| Suggested improvement | Review requirements for a safe, understandable risk explanation before extending the API or UI. |
| Hypothetical task summary | 8 example passes; 0 example fails, blocked or not attempted. |
| Illustrative participant assessment | **Accept with changes for the API demonstration only.** More explanation and integration work are needed before wider acceptance. |
| Evaluator recommendation | Continue testing with actual participants; no actual sign-off was obtained. |

## How to use these examples

These entries show how the form could be completed if each specified response were observed. They are **not a test report**: the participant comments, ratings and 8/8 summaries are invented examples, and no acceptance decision follows from them. For the actual Chapter 5 evaluation, run the [current-prototype UAT](uat-current-prototype.md) with consenting participants, record their real responses and assistance, and report both successful and unsuccessful outcomes.

The model files have previously produced a scikit-learn version-mismatch warning in this workspace. Check compatibility before relying on model outputs; if inference is unavailable, record affected tasks as blocked rather than copying the illustrative values above.
