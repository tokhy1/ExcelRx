import { db } from "@excelrx/database";
import { users, emailVerifications } from "@excelrx/database";
import { eq, desc } from "drizzle-orm";
import { OTP } from "otplib";

const API_URL = "http://localhost:4000/api/v1/auth";
let cookieString = "";
let accessToken = "";
let csrfToken = "";

async function fetchApi(path: string, options: any = {}) {
  const headers: any = {
    "Content-Type": "application/json",
  };
  
  if (cookieString) {
    headers["Cookie"] = cookieString;
  }
  
  if (accessToken) {
    headers["Authorization"] = `Bearer ${accessToken}`;
  }
  
  if (csrfToken && (options.method === "POST" || options.method === "PUT" || options.method === "DELETE")) {
    headers["X-CSRF-Token"] = csrfToken;
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...headers,
      ...options.headers,
    },
  });

  const setCookie = res.headers.get("set-cookie");
  if (setCookie) {
    cookieString = setCookie;
    
    // Extract CSRF token if present
    const match = setCookie.match(/_csrf=([^;]+)/);
    if (match) {
      csrfToken = decodeURIComponent(match[1]);
    }
  }

  let body;
  try {
    body = await res.json();
  } catch (e) {
    body = await res.text();
  }

  return { status: res.status, body, headers: res.headers };
}

async function runTest() {
  console.log("=== STARTING AUTH FIXES TEST ===\n");
  
  const testEmail = `test.user.${Date.now()}@example.com`;
  const password = "Password123!";

  // 1. REGISTER
  console.log("1. Registering new user...");
  const regRes = await fetchApi("/register", {
    method: "POST",
    body: JSON.stringify({
      email: testEmail,
      password,
      firstName: "Test",
      lastName: "User",
      phone: `+447${Math.floor(100000000 + Math.random() * 900000000)}`,
      dateOfBirth: "1990-01-01"
    })
  });
  console.log(`Register status: ${regRes.status}`);
  if (regRes.status !== 201) throw new Error("Registration failed: " + JSON.stringify(regRes.body));

  // 2. ATTEMPT LOGIN (UNVERIFIED)
  console.log("\n2. Attempting login without verifying email (Testing no-grace-period)...");
  const loginFailRes = await fetchApi("/login", {
    method: "POST",
    body: JSON.stringify({ email: testEmail, password })
  });
  console.log(`Login status: ${loginFailRes.status}`);
  console.log(`Response: ${JSON.stringify(loginFailRes.body)}`);
  if (loginFailRes.status !== 401) throw new Error("Login should have failed for unverified email!");
  console.log("SUCCESS: Grace period removal works. Got 401 Unauthorized.");

  // 3. VERIFY EMAIL
  console.log("\n3. Finding verification token in DB...");
  const userRows = await db.select().from(users).where(eq(users.email, testEmail));
  const user = userRows[0];
  
  console.log("Marking user email as verified manually in DB...");
  await db.update(users).set({ emailVerified: true }).where(eq(users.id, user.id));

  // 4. ATTEMPT LOGIN (VERIFIED)
  console.log("\n4. Attempting login AFTER verification...");
  const loginRes = await fetchApi("/login", {
    method: "POST",
    body: JSON.stringify({ email: testEmail, password })
  });
  console.log(`Login status: ${loginRes.status}`);
  if (loginRes.status !== 200) throw new Error("Login should succeed now!");
  accessToken = loginRes.body.accessToken;
  console.log("Access Token acquired (starts with): " + accessToken.substring(0, 20) + "...");
  console.log("CSRF Token acquired: " + csrfToken);

  // 5. SETUP MFA
  console.log("\n5. Setting up MFA...");
  const setupMfaRes = await fetchApi("/mfa/setup", { method: "POST" });
  console.log(`Setup MFA status: ${setupMfaRes.status}`);
  if (setupMfaRes.status !== 200) throw new Error("Failed to setup MFA");
  const otpauthUrl = setupMfaRes.body.otpauthUrl;
  
  const secretMatch = otpauthUrl.match(/secret=([^&]+)/);
  if (!secretMatch) throw new Error("Could not find secret in otpauth URL");
  const totpSecret = secretMatch[1];
  
  const totp = new OTP({ strategy: "totp" });
  const totpCode = totp.generateSync({ secret: totpSecret });

  // 6. ENABLE MFA
  console.log("\n6. Enabling MFA with code: " + totpCode);
  const enableMfaRes = await fetchApi("/mfa/enable", {
    method: "POST",
    body: JSON.stringify({ totpCode })
  });
  console.log(`Enable MFA status: ${enableMfaRes.status}`);
  if (enableMfaRes.status !== 200) throw new Error("Failed to enable MFA: " + JSON.stringify(enableMfaRes.body));
  
  cookieString = "";
  accessToken = "";
  csrfToken = "";
  console.log("\nLogged out manually (cleared cookies/tokens in script).");

  // 7. LOGIN WITH MFA ENABLED -> GET CHALLENGE TOKEN
  console.log("\n7. Logging in again with MFA enabled...");
  const mfaLoginRes = await fetchApi("/login", {
    method: "POST",
    body: JSON.stringify({ email: testEmail, password })
  });
  console.log(`Login status: ${mfaLoginRes.status}`);
  console.log(`Response contains mfaChallenge: ${mfaLoginRes.body.mfaRequired}`);
  if (mfaLoginRes.status !== 200 || !mfaLoginRes.body.mfaRequired) {
    throw new Error("Expected 200 OK with mfaRequired: true for MFA Challenge");
  }
  const mfaChallengeToken = mfaLoginRes.body.mfaToken;

  // 8. TEST CRITICAL MFA BYPASS
  console.log("\n8. Testing Critical MFA bypass (F1)... Attempting to use mfaChallengeToken as accessToken...");
  accessToken = mfaChallengeToken; 
  const bypassRes = await fetchApi("/me", { method: "GET" });
  console.log(`Bypass attempt status: ${bypassRes.status}`);
  if (bypassRes.status !== 401) {
    throw new Error(`CRITICAL: MFA Bypass is still working! Received status ${bypassRes.status}`);
  }
  console.log("SUCCESS: MFA Bypass correctly rejected with 401 Unauthorized!");
  
  // 9. VERIFY MFA LOGIN
  console.log("\n9. Verifying MFA Login with correct TOTP...");
  
  // Clear the replay protection timestamp from step 6 so we don't hit the 30s replay wall
  // (because the test script executes in under 1 second, the TOTP code is identical)
  await db.update(users).set({ mfaLastUsedAt: null }).where(eq(users.id, user.id));
  
  const newTotpCode = totp.generateSync({ secret: totpSecret });
  const mfaVerifyRes = await fetchApi("/mfa/login-verify", {
    method: "POST",
    body: JSON.stringify({ mfaToken: mfaChallengeToken, totpCode: newTotpCode })
  });
  console.log(`MFA Verify status: ${mfaVerifyRes.status}`);
  if (mfaVerifyRes.status !== 200) {
    throw new Error("MFA Verify failed! Response: " + JSON.stringify(mfaVerifyRes.body));
  }
  console.log("SUCCESS: Fully authenticated via MFA!");
  
  // 10. VERIFY REPLAY PROTECTION (F9)
  console.log("\n10. Testing F9 TOTP Replay Protection...");
  const replayRes = await fetchApi("/mfa/login-verify", {
    method: "POST",
    body: JSON.stringify({ mfaToken: mfaChallengeToken, totpCode: newTotpCode })
  });
  console.log(`Replay Verify status: ${replayRes.status}`);
  if (replayRes.status !== 401) {
    throw new Error(`F9 FAILED: Replay attempt returned ${replayRes.status} instead of 401`);
  }
  console.log("SUCCESS: Replay attempt correctly rejected with 401 Unauthorized!");
  
  console.log("\n=== ALL FIXES VERIFIED SUCCESSFULLY ===");
  process.exit(0);
}

runTest().catch(e => {
  console.error("Test failed:");
  console.error(e);
  process.exit(1);
});
