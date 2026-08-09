# ExcelRx - Complete Testing Guide

## 🚀 Step 1: Start All Services

Open **3 separate terminal windows**:

### Terminal 1: Database Services
```powershell
cd "D:\Programming\WORK\Projects\Samir Projects\ExcelRx"
docker-compose -f docker/docker-compose.dev.yml up postgres redis minio mailhog
```
Wait for: "database system is ready to accept connections"

### Terminal 2: API Server
```powershell
cd "D:\Programming\WORK\Projects\Samir Projects\ExcelRx"
pnpm --filter @excelrx/api dev
```
Wait for: "Nest application successfully started"

### Terminal 3: Web Frontend
```powershell
cd "D:\Programming\WORK\Projects\Samir Projects\ExcelRx"
pnpm --filter @excelrx/web dev
```
Wait for: "Ready in X.Xs"

### (Optional) Terminal 4: Stripe CLI for Webhooks
**Only if you have Stripe CLI installed:**
```powershell
stripe listen --forward-to localhost:4000/api/v1/payments/webhook
```
This will output a webhook signing secret. Copy it and update `.env.local`:
```
STRIPE_WEBHOOK_SECRET="whsec_..."
```
Then restart the API (Terminal 2).

---

## 🧪 Step 2: Test User Registration & Login

### 2.1 Open Browser
Navigate to: **http://localhost:3000**

You should see the landing page (or coming soon page if FEATURE_PUBLIC_LAUNCH=false).

### 2.2 Register a New Account
1. Click **"Register"** or navigate to **http://localhost:3000/register**
2. Fill in the form:
   - Email: `test@example.com`
   - Password: `TestPass123!`
   - First Name: `Test`
   - Last Name: `User`
   - Phone: `07123456789`
   - Date of Birth: `1990-01-01`
3. Click **"Create Account"**

### 2.3 Verify Email
1. Open **http://localhost:8025** (MailHog - email catcher)
2. Find the "Verify your ExcelRx account" email
3. Click the verification link
4. You should be redirected to the login page

### 2.4 Login
1. Navigate to **http://localhost:3000/login**
2. Enter:
   - Email: `test@example.com`
   - Password: `TestPass123!`
3. Click **"Sign In"**
4. You should be redirected to `/account`

### 2.5 Verify Profile Page
- ✅ You see your profile information
- ✅ You see "Enable 2FA" option
- ✅ You see "Change Password" option
- ✅ You see "Active Sessions" section

---

## 🛒 Step 3: Test Product Catalog

### 3.1 Browse Products
Navigate to: **http://localhost:3000/products**

You should see:
- ✅ Product cards with images
- ✅ Product names and descriptions
- ✅ Prices displayed
- ✅ "Prescription Only" badges on POM products

### 3.2 View Product Detail
Click on any product (e.g., "Finasteride 1mg Tablets")

You should see:
- ✅ Product description
- ✅ Variant selection (different strengths/pack sizes)
- ✅ Pricing for each variant
- ✅ "Prescription Required" notice for POM products

### 3.3 Browse Treatments
Navigate to: **http://localhost:3000/treatments**

You should see:
- ✅ Treatment cards (Hair Loss, Erectile Dysfunction, etc.)
- ✅ Treatment descriptions
- ✅ Associated products

---

## 💊 Step 4: Test Consultation Flow (Prescription Products)

### 4.1 Start a Consultation
1. Navigate to: **http://localhost:3000/treatments/finasteride**
2. Click **"Start Consultation"**
3. You'll be redirected to the questionnaire

### 4.2 Complete Medical Questionnaire
Answer all questions:
1. **"Are you currently pregnant or breastfeeding?"** → Select **"No"**
2. **"How long have you been experiencing hair loss?"** → Select **"1-2 years"**
3. **"Have you been diagnosed with any scalp conditions?"** → Select **"No"**
4. **"List any medications you are currently taking"** → Type **"None"**

Click **"Submit"** after each question.

### 4.3 Verify Consultation Submission
After submitting all answers:
- ✅ You see "Answers Submitted Successfully" message
- ✅ Consultation status shows as "Pending Review"

### 4.4 Check Consultation in Account
Navigate to: **http://localhost:3000/account**

Scroll to "My Consultations" section:
- ✅ You see your consultation listed
- ✅ Status: **"Pending Review"**
- ✅ Created date shown

---

## 👨‍⚕️ Step 5: Simulate Doctor Approval

**Since we don't have a doctor user yet, we'll approve the consultation directly in the database:**

### 5.1 Open Database Shell
```powershell
docker exec -it excelrx-postgres psql -U postgres -d excelrx
```

### 5.2 Update Consultation Status
```sql
-- Find your consultation
SELECT id, status, patient_id FROM consultations ORDER BY created_at DESC LIMIT 1;

-- Update to 'approved' (replace the UUID with your actual consultation ID)
UPDATE consultations 
SET status = 'approved', 
    reviewed_at = NOW(),
    doctor_id = NULL
WHERE id = 'YOUR_CONSULTATION_ID_HERE';

-- Verify
SELECT id, status, reviewed_at FROM consultations WHERE id = 'YOUR_CONSULTATION_ID_HERE';

-- Exit
\q
```

### 5.3 Verify in Account Page
Refresh **http://localhost:3000/account**

- ✅ Consultation status now shows **"Approved"**
- ✅ **"Proceed to Checkout"** button appears

---

## 💳 Step 6: Test Checkout & Payment

### 6.1 Navigate to Checkout
Click the **"Proceed to Checkout"** button from your account page, or navigate to:
```
http://localhost:3000/checkout?consultationId=YOUR_CONSULTATION_ID&variantId=YOUR_VARIANT_ID
```

**Note:** You'll need the variant ID. Get it from the database:
```powershell
docker exec -it excelrx-postgres psql -U postgres -d excelrx -c "SELECT id, sku, price FROM product_variants LIMIT 5;"
```

Copy one variant ID and use it in the URL.

### 6.2 Fill Checkout Form
On the checkout page:
1. **Order Summary** - Shows your selected product variant and price
2. **Shipping Address** - Fill in:
   - Name: `Test User`
   - Address Line 1: `123 Test Street`
   - City: `London`
   - Postal Code: `SW1A 1AA`
   - Country: `United Kingdom`
3. **Payment Details** - Use Stripe test card:
   - Card Number: `4242 4242 4242 4242`
   - Expiry: Any future date (e.g., `12/30`)
   - CVC: Any 3 digits (e.g., `123`)
   - ZIP: `SW1A 1AA`

### 6.3 Complete Payment
Click **"Pay £XX.XX"** button

Expected flow:
1. Payment form submits
2. Stripe processes the payment (2-3 seconds)
3. You're redirected to `/checkout/success`

### 6.4 Verify Success Page
On the success page:
- ✅ "Payment Successful!" message
- ✅ Order number displayed
- ✅ Payment ID shown
- ✅ "Continue Shopping" button

---

## 🔍 Step 7: Verify Payment in Database

### 7.1 Check Orders Table
```powershell
docker exec -it excelrx-postgres psql -U postgres -d excelrx
```

```sql
-- Check your order
SELECT id, order_number, status, subtotal, vat_total, total 
FROM orders 
ORDER BY created_at DESC 
LIMIT 1;

-- Check order items
SELECT * FROM order_items 
WHERE order_id = 'YOUR_ORDER_ID_HERE';

-- Check payment
SELECT * FROM payments 
WHERE order_id = 'YOUR_ORDER_ID_HERE';

\q
```

Expected:
- ✅ Order status: `paid` or `awaiting_payment`
- ✅ Payment status: `succeeded`
- ✅ Stripe PaymentIntent ID recorded

### 7.2 Check Order Status History
```sql
SELECT from_status, to_status, note, created_at 
FROM order_status_history 
WHERE order_id = 'YOUR_ORDER_ID_HERE'
ORDER BY created_at;
```

Expected:
- ✅ Status transition: `pending` → `payment_pending` → `paid`
- ✅ Notes: "Payment confirmed via Stripe"

---

## 🪝 Step 8: Test Webhooks (With Stripe CLI)

**If you have Stripe CLI running (Terminal 4):**

### 8.1 Trigger Test Event
```powershell
stripe trigger payment_intent.succeeded
```

### 8.2 Check Webhook Processing
```powershell
docker exec -it excelrx-postgres psql -U postgres -d excelrx -c "SELECT * FROM processed_webhooks ORDER BY created_at DESC LIMIT 5;"
```

Expected:
- ✅ Event ID recorded
- ✅ `processed_at` timestamp set
- ✅ No duplicate entries (idempotency working)

### 8.3 Test Idempotency
Trigger the same event again:
```powershell
stripe trigger payment_intent.succeeded
```

Check the database again:
- ✅ Still only one entry for that event ID
- ✅ No duplicate processing

---

## 🧪 Step 9: Test Edge Cases

### 9.1 Test Invalid Payment
1. Go to checkout
2. Use Stripe's failing test card: `4000 0000 0000 0002`
3. Complete the form
4. Expected: Payment fails, error message shown, order remains `awaiting_payment`

### 9.2 Test Unauthorized Access
1. Logout from your account
2. Try to access: `http://localhost:3000/account`
3. Expected: Redirected to login page

### 9.3 Test Rate Limiting
```powershell
# Make 100+ rapid requests to an endpoint
1..100 | ForEach-Object { Invoke-RestMethod -Uri "http://localhost:4000/api/v1/health" }
```

Expected: After 100 requests in 60 seconds, you get `429 Too Many Requests`

### 9.4 Test Webhook Signature Verification
Send a fake webhook without proper signature:
```powershell
Invoke-RestMethod -Uri "http://localhost:4000/api/v1/payments/webhook" -Method POST -ContentType "application/json" -Body '{"type":"payment_intent.succeeded"}'
```

Expected: `400 Bad Request` - "Webhook signature verification failed"

---

## ✅ Step 10: Final Verification Checklist

### API Endpoints
- [ ] `GET /health` returns 200
- [ ] `POST /auth/register` creates user
- [ ] `POST /auth/login` returns JWT token
- [ ] `POST /payments/intent` creates PaymentIntent (with auth)
- [ ] `POST /payments/webhook` processes events (with signature)
- [ ] `GET /orders` returns user's orders (with auth)
- [ ] `GET /orders/:id` returns order details (with auth)

### Frontend Pages
- [ ] `/` - Landing page loads
- [ ] `/login` - Login form works
- [ ] `/register` - Registration form works
- [ ] `/account` - Profile page (protected)
- [ ] `/products` - Product catalog loads
- [ ] `/products/:slug` - Product detail works
- [ ] `/treatments` - Treatment list loads
- [ ] `/treatments/:slug/consult` - Questionnaire works (protected)
- [ ] `/checkout` - Checkout page works (protected)
- [ ] `/checkout/success` - Success page works

### Database
- [ ] All 9 commerce tables exist
- [ ] Orders table has correct data after checkout
- [ ] Order items table has line items
- [ ] Payments table has Stripe PaymentIntent ID
- [ ] Order status history has transitions
- [ ] Processed webhooks table has event IDs

### Security
- [ ] JWT required for protected routes
- [ ] CSRF token validated on mutations
- [ ] Rate limiting prevents abuse
- [ ] Webhook signature verified
- [ ] Webhook idempotency prevents duplicates

---

## 🐛 Common Issues & Solutions

### Issue: Web frontend won't start
**Solution:** Check if port 3000 is already in use:
```powershell
netstat -ano | findstr :3000
# If something is running, kill it:
Stop-Process -Id <PID> -Force
```

### Issue: API returns "Database connection failed"
**Solution:** Make sure Docker containers are running:
```powershell
docker-compose -f docker/docker-compose.dev.yml up postgres redis minio mailhog
```

### Issue: Checkout page shows "No variant selected"
**Solution:** You need to pass a valid variant ID in the URL. Get one from the database:
```powershell
docker exec -it excelrx-postgres psql -U postgres -d excelrx -c "SELECT id FROM product_variants LIMIT 1;"
```

### Issue: Payment doesn't go through
**Solution:** 
1. Check Stripe keys in `.env.local` are correct
2. Make sure API server restarted after adding keys
3. Check browser console for Stripe.js errors
4. Verify Stripe test card number: `4242 4242 4242 4242`

### Issue: Webhook not processing
**Solution:** 
1. Make sure Stripe CLI is running and forwarding to correct URL
2. Check webhook signing secret matches in `.env.local`
3. Check API logs for webhook errors
4. Verify raw body parsing is enabled in `main.ts`

---

## 📊 Summary

If all tests pass:
- ✅ User registration and email verification works
- ✅ Product catalog displays correctly
- ✅ Consultation questionnaire flow works
- ✅ Doctor approval flow works (via DB)
- ✅ Checkout with Stripe Elements works
- ✅ Payment processing works (test mode)
- ✅ Order creation and status tracking works
- ✅ Webhook processing works (with Stripe CLI)
- ✅ All security measures are in place
- ✅ Database has all required tables and data

**You're ready for the next phase: Admin Panel (Day 11-13)**
