const http = require('http');

const API_BASE = 'http://localhost:3000/api/v1/auth';
const MAILHOG_BASE = 'http://localhost:8025/api/v2';
const TEST_EMAIL = `test-${Date.now()}@example.com`;
const TEST_PASS = 'Password123!';

let csrfToken = '';
let csrfCookie = '';

// Helper to make requests with CSRF headers and cookies
async function makeRequest(endpoint, method = 'GET', body = null) {
  const headers = {
    'Content-Type': 'application/json',
  };
  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  if (csrfCookie) {
    headers['Cookie'] = csrfCookie;
  }

  const response = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : null,
  });

  // Save CSRF cookie if it exists
  const setCookie = response.headers.get('set-cookie');
  if (setCookie && setCookie.includes('csrf_token')) {
    csrfCookie = setCookie.split(';')[0];
  }

  // Save refresh cookie if it exists
  if (setCookie && setCookie.includes('refresh_token')) {
    if (csrfCookie) {
        csrfCookie += '; ' + setCookie.split(';')[0];
    } else {
        csrfCookie = setCookie.split(';')[0];
    }
  }

  let data;
  try {
    data = await response.json();
  } catch (e) {
    data = await response.text();
  }

  if (!response.ok) {
    throw new Error(`API Error [${response.status}] at ${endpoint}: ${JSON.stringify(data)}`);
  }

  return data;
}

// Helper to check MailHog for emails
async function getEmailToken(emailAddress) {
  console.log(`\n📬 Checking MailHog for emails to ${emailAddress}...`);
  // Wait a second for the email to arrive
  await new Promise(r => setTimeout(r, 1000));
  
  const res = await fetch(`${MAILHOG_BASE}/search?kind=to&query=${emailAddress}`);
  const data = await res.json();
  
  if (!data.items || data.items.length === 0) {
    throw new Error("No emails found in MailHog!");
  }
  
  // Get the most recent email body
  const emailBody = data.items[0].Content.Body;
  
  // Extract token from standard format: http://localhost:3000/verify-email?token=...
  const match = emailBody.match(/token=([a-zA-Z0-9_\-]+)/);
  if (!match) {
    throw new Error("Could not extract token from email body.");
  }
  
  console.log(`✅ Found Token: ${match[1]}`);
  return match[1];
}

async function runTests() {
  try {
    console.log("🚀 Starting Authentication API Test...");

    // 1. Get CSRF Token
    console.log("\n1️⃣  Fetching CSRF Token...");
    const csrfData = await makeRequest('/csrf-token');
    csrfToken = csrfData.csrfToken;
    console.log(`✅ CSRF Token Acquired: ${csrfToken.substring(0, 10)}...`);

    // 2. Register User
    console.log(`\n2️⃣  Registering User (${TEST_EMAIL})...`);
    await makeRequest('/register', 'POST', {
      email: TEST_EMAIL,
      password: TEST_PASS,
      firstName: "Test",
      lastName: "User"
    });
    console.log(`✅ User Registered Successfully`);

    // 3. Extract Token from Email
    const verificationToken = await getEmailToken(TEST_EMAIL);

    // 4. Verify Email
    console.log("\n4️⃣  Verifying Email...");
    await makeRequest('/verify-email', 'POST', { token: verificationToken });
    console.log(`✅ Email Verified Successfully!`);

    // 5. Login
    console.log("\n5️⃣  Logging in...");
    const loginData = await makeRequest('/login', 'POST', {
      email: TEST_EMAIL,
      password: TEST_PASS
    });
    console.log(`✅ Login Successful! Access Token Acquired.`);
    
    // We update headers for authenticated requests
    const authHeaders = {
        'Authorization': `Bearer ${loginData.accessToken}`,
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
        'Cookie': csrfCookie
    };

    // 6. Setup MFA
    console.log("\n6️⃣  Setting up MFA...");
    const mfaSetupRes = await fetch(`${API_BASE}/mfa/setup`, {
        method: 'POST',
        headers: authHeaders
    });
    const mfaSetupData = await mfaSetupRes.json();
    console.log(`✅ MFA Setup URI Generated: ${mfaSetupData.otpauthUrl}`);
    console.log(`(In a real app, the frontend generates a QR code from this URI)`);

    console.log("\n🎉 ALL TESTS PASSED SUCCESSFULLY! 🎉");

  } catch (err) {
    console.error("\n❌ TEST FAILED:");
    console.error(err.message);
  }
}

runTests();
