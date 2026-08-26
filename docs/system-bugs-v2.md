# ADDITIONAL BUG QUEUE

Continue the same strict execution protocol already defined above.

You must still:

**WORK ON EXACTLY ONE BUG AT A TIME.**

For every bug:

**INVESTIGATE → IDENTIFY ROOT CAUSE → FIX → TEST → VERIFY → REPORT → STOP**

Do NOT start the next bug until I explicitly approve it.

Do NOT batch these bugs together.

Do NOT treat them as one large "payment/pharmacy/order" task.

Each bug must be independently completed and verified.

---

# BUG-21 — Pharmacy Sees Orders Before Customer Payment

## Problem

An order appears in the Pharmacy page before the customer has actually paid for it.

Current behavior appears to be influenced by the Doctor approving the consultation.

This may be incorrect depending on the intended order lifecycle.

## Investigation

Trace the complete lifecycle:

Consultation
→ Doctor Approval
→ Treatment/Order Creation
→ Payment Required
→ Payment Success
→ Order Paid
→ Pharmacy Visibility

Determine exactly:

* When an order is created
* When it becomes actionable
* What status it receives
* When Pharmacy should be allowed to see it
* Whether Pharmacy should see unpaid orders at all
* Whether Doctor approval alone should make an order visible
* Whether payment status and order status are incorrectly coupled

Do NOT simply hide unpaid orders in the frontend.

The backend must enforce the correct eligibility rule.

## Verification

Verify at minimum:

1. Consultation is approved.
2. Customer has NOT paid.
3. Pharmacy cannot process/dispense the order.
4. Customer completes payment.
5. Payment is confirmed server-side.
6. Order becomes eligible for Pharmacy.
7. Pharmacy sees the correct order.
8. Refreshing the application preserves the correct state.

Also verify unauthorized API access directly.

Then STOP.

---

# BUG-22 — Payment/Card Data Persists Across Different Accounts

## Problem

After purchasing with a credit card, logging out and signing in with another account appears to retain payment/card-related information associated with the previous user through a service called OneLink.

It is currently unclear whether this is caused by:

* Test mode
* Browser storage
* Cookies
* Cached frontend state
* OneLink customer/session state
* Payment provider behavior
* Backend persistence
* Account/customer identity mapping
* Shared browser session
* Incorrect frontend initialization

## CRITICAL SECURITY REQUIREMENT

Do NOT guess the cause.

Do NOT simply clear the frontend UI.

You must determine the actual source of the persisted information.

Trace:

Browser
→ cookies/localStorage/sessionStorage
→ frontend payment integration
→ OneLink
→ backend
→ payment provider
→ customer/payment identity

Determine exactly where the data comes from.

Verify whether sensitive payment data is actually being stored, tokenized, or merely displayed from a payment-provider customer/session.

Determine whether the second account is improperly associated with the previous account's payment identity.

## Required Verification

Test:

User A
→ login
→ payment flow
→ logout
→ clear/no clear browser state as appropriate
→ login User B
→ payment flow

Verify that User B cannot:

* See User A's payment information
* Use User A's payment identity incorrectly
* See User A's transaction data
* Reuse User A's customer/session association

Also test refresh and a fresh browser/session.

If the behavior is caused by intentionally persisted payment-provider data rather than a security bug, document exactly why and whether the current behavior is acceptable.

Do not call this fixed until the root cause is proven.

Then STOP.

---

# BUG-23 — Pharmacy "Mark Dispensed" Does Not Update Status

## Problem

The Pharmacy page has a "Mark Dispensed" action, but when it is clicked, the order status does not change to `Dispensed`.

Investigate:

* Frontend mutation
* API endpoint
* HTTP method
* Request payload
* Authorization
* Backend business logic
* Database mutation
* Status transition rules
* Response handling
* Cache invalidation
* UI refresh

Do not fake the state locally.

The database and backend must become the source of truth.

## Verification

Test:

Eligible order
→ Pharmacy clicks Mark Dispensed
→ backend authorization
→ business rule validation
→ database status update
→ API response
→ Pharmacy UI updates
→ User UI sees correct status where applicable.

Also test invalid status transitions.

Then STOP.

---

# BUG-24 — Pharmacy Order Status Workflow Is Incorrect / Unclear

## Problem

There is a status called `Processing` or `Process` between `Paid` and `Dispensed`, but the actual business purpose and transition rules are unclear.

Do NOT arbitrarily rename or remove statuses.

First inspect:

* Database enums/statuses
* Backend transition logic
* Pharmacy workflow
* Order workflow
* Prescription workflow
* User Dashboard
* Admin Dashboard
* Existing requirements
* Seed data
* Existing UI labels

Determine the actual state machine.

Document:

* Every valid status
* Meaning of each status
* Who can transition to it
* Previous valid states
* Next valid states
* Whether transitions are automatic or manual

If changes are required, implement the correct state machine consistently across backend and frontend.

The state machine must prevent invalid transitions.

Then test the complete order lifecycle.

STOP after verification.

---

# BUG-25 — Consultation Status Is Inconsistent Between Frontends

## Problem

There are two consultation experiences:

* `/consultations`
* `/account/consultations`

After the Doctor approves the consultation, the status appears correct in `/consultations`, but `/account/consultations` continues to show:

> "Approved"

even after the order has become completed/shipped/dispensed or otherwise progressed.

This indicates a likely synchronization/state-model problem.

## Investigation

Determine whether the issue is:

* Different API sources
* Different DTOs
* Cached frontend state
* Incorrect consultation status mapping
* Order status not being incorporated
* Incorrect query
* Stale server state
* Incorrect relationship between consultation and order
* Separate status models being confused

Do not simply make one frontend copy the other.

Determine the correct source of truth.

## Verification

Test:

Consultation pending
→ doctor approves
→ user sees approved
→ order created
→ payment
→ paid
→ processing
→ dispensed/shipped/completed

Verify both consultation pages display the correct status at every relevant point.

Then STOP.

---

# BUG-26 — Idempotency Key Reused With Different Payment Parameters

## Problem

Attempting to order/pay the same consultation/order again returns:

`Keys for idempotent requests can only be used with the same parameters they were first used with.`

This indicates that an idempotency key is being reused with different request parameters.

## Investigation

Trace:

Frontend request
→ idempotency key generation
→ API client
→ backend
→ payment provider
→ retry behavior

Determine:

* Where the key is generated
* How long it remains valid
* Whether it is tied to an order
* Whether it is reused incorrectly
* Whether retries intentionally reuse the key
* Whether different operations accidentally share the same key
* Whether changing order parameters incorrectly reuses the key
* Whether the frontend is retrying automatically

## Correct behavior

Idempotency should protect against duplicate operations.

It must NOT prevent legitimate new operations.

Do not solve this by simply generating a random key for every request without understanding retry/idempotency requirements.

Design the correct lifecycle.

## Verification

Test:

* Initial payment
* Network retry
* Browser refresh
* Double-click
* Same payment request retry
* Different payment request
* Different order
* Different parameters
* Failed payment followed by retry

Verify duplicate charges cannot occur while legitimate retries still work.

Then STOP.

---

# BUG-27 — Wrong Product Variant Used For Payment

## Problem

When a customer selects a specific product variant before consultation/payment, checkout/payment uses the default or first variant instead of the selected variant.

This is a serious pricing/order integrity problem.

## Investigation

Trace:

User selection
→ Treatment
→ Consultation
→ selected product
→ selected variant
→ order creation
→ order item
→ price
→ payment amount

Determine where the selected variant is lost.

Inspect:

* Frontend state
* API payload
* Backend DTO
* Database relations
* Order creation
* Variant lookup
* Price calculation

Do NOT trust the client-provided price.

The backend must resolve the authoritative variant and price from trusted data.

## Verification

Test at least:

* First variant
* Second variant
* Different prices
* Different quantities
* Refresh before payment
* Re-enter checkout
* Duplicate submission

Verify:

Selected variant = stored order variant = displayed order variant = payment amount.

Then STOP.

---

# BUG-28 — Doctor Sees Raw Values Instead of Human-Readable Labels

## Problem

In the Doctor Dashboard, questionnaire/consultation answers are displayed as raw technical values such as:

`true`
`false`

instead of the intended human-readable labels such as:

`Yes`
`No`

The same issue may exist for:

* Select options
* Enum values
* Questionnaire answers
* Boolean fields
* Other question types

## Investigation

Determine where labels are defined and where they are lost.

Check:

* Questionnaire schema
* Option definitions
* Stored answers
* API DTO
* Doctor UI
* Question type mapping

Do not hardcode labels in the Doctor UI if the actual label belongs to the questionnaire configuration.

## Verification

Test multiple question types and confirm that:

* The stored value remains correct
* The display value is human-readable
* No sensitive/internal identifiers are exposed
* Doctor can understand the response
* User answers remain semantically correct

Then STOP.

---

# BUG-29 — Seeded Development Orders Have Invalid Payment State

## Problem

Development data contains orders with statuses such as:

`Approved`
and awaiting payment.

Attempting to pay/order these seeded orders produces an API error.

There is also a reported "buy without payment" flow failure.

## Investigation

Determine whether this is caused by:

* Invalid seed data
* An incomplete order lifecycle
* An unsupported legacy state
* Payment endpoint assumptions
* Missing required payment records
* Invalid status transition
* Missing consultation/order relationship
* Frontend attempting to pay an order that should not exist in that state

Do NOT hide or delete the error without understanding the underlying state machine.

Determine whether:

1. The seed data is invalid and should be corrected.
2. The application must support this legitimate state.
3. The payment flow needs to handle this state.
4. The order should never exist in this state.

## Verification

Test seeded orders and newly created orders separately.

Verify that production-like order creation can never generate invalid payment states.

Also ensure development seed data represents valid domain states.

Then STOP.

---

# 10. ADDITIONAL CROSS-BUG AUDIT RULE

While fixing the above bugs, pay special attention to the common domain relationship:

**Consultation → Treatment → Product Variant → Order → Payment → Pharmacy → Fulfillment**

Any bug that reveals a problem in this lifecycle should be investigated carefully.

However:

**Do NOT fix unrelated lifecycle bugs automatically.**

If you discover another bug, record it and continue working only on the current bug unless it is an unavoidable blocker.

---

# 11. FINAL STOP CONDITION

After completing each bug, provide:

## BUG-X RESULT

**Root Cause:**
...

**Changes Made:**
...

**Files / Areas Changed:**
...

**Verification Performed:**
...

**Result:**
PASS / FAIL / BLOCKED

**Remaining Concerns:**
...

Then finish with exactly:

> **BUG-X completed. Waiting for your approval before starting the next bug.**

Do not start another bug automatically.