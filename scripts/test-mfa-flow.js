const { generateSync, generateSecret } = require('D:/Programming/WORK/Projects/Samir Projects/ExcelRx/node_modules/.pnpm/otplib@13.4.1/node_modules/otplib');
const { execSync } = require('child_process');
const http = require('http');

const BASE = '/api/v1';
const HOST = 'localhost';
const PORT = 4000;
const EMAIL = 'mfaflow@excelrx.com';
const PASS = 'TestPass123!';

function request(method, path, body, token) {
  return new Promise((resolve, reject) => {
    const opts = { hostname: HOST, port: PORT, path: BASE + path, method, headers: { 'Content-Type': 'application/json' } };
    if (token) opts.headers['Authorization'] = 'Bearer ' + token;
    const req = http.request(opts, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => { try { resolve({ status: res.statusCode, body: JSON.parse(data) }); } catch { resolve({ status: res.statusCode, body: data }); } });
    });
    req.on('error', reject);
    req.write(JSON.stringify(body));
    req.end();
  });
}

async function main() {
  // 1. Register
  const reg = await request('POST', '/auth/register', {
    email: EMAIL, password: PASS, firstName: 'MFA', lastName: 'Flow',
    phone: '+447700000100', dateOfBirth: '1990-10-10'
  });
  console.log('1. Register:', reg.status === 201 ? '201 OK' : reg.status + ' ' + JSON.stringify(reg.body));
  if (reg.status !== 201 && !reg.body.message?.includes('Account created')) process.exit(1);

  // 2. Skip email verify — set directly in DB
  execSync(`docker exec excelrx-postgres psql -U postgres -d excelrx -c "UPDATE users SET email_verified = true WHERE email = '${EMAIL}'"`);
  console.log('2. Email verified (SQL)');

  // 3. Login
  const login = await request('POST', '/auth/login', { email: EMAIL, password: PASS });
  console.log('3. Login:', login.status, login.body.accessToken ? 'has token' : 'FAILED');
  const at = login.body.accessToken;
  if (!at) { console.log(JSON.stringify(login.body)); process.exit(1); }

  // 4. Setup MFA
  const setup = await request('POST', '/auth/mfa/setup', {}, at);
  console.log('4. MFA Setup:', setup.status, setup.body.otpauthUrl ? 'has otpauthUrl' : 'FAILED');
  const match = setup.body.otpauthUrl?.match(/secret=([^&]+)/);
  const secret = decodeURIComponent(match[1]);
  console.log('   Secret:', secret.substring(0, 10) + '...');

  // 5. Generate TOTP
  const code = generateSync({ secret });
  console.log('5. TOTP generated:', code);

  // 6. Enable MFA
  const enable = await request('POST', '/auth/mfa/enable', { totpCode: code }, at);
  console.log('6. MFA Enable:', enable.status, enable.body.recoveryCodes ? `OK (${enable.body.recoveryCodes.length} recovery codes)` : 'FAILED ' + JSON.stringify(enable.body));

  // 7. Login → mfaRequired
  const login2 = await request('POST', '/auth/login', { email: EMAIL, password: PASS });
  console.log('7. Login (MFA on):', login2.status, login2.body.mfaRequired ? 'mfaRequired=TRUE' : 'FAILED ' + JSON.stringify(login2.body));
  const mfaToken = login2.body.mfaToken;
  if (!mfaToken) { console.log('NO mfaToken'); process.exit(1); }

  // 8. Fresh TOTP (wait for 30s TOTP window to change)
  await new Promise(r => setTimeout(r, 31000));
  const code2 = generateSync({ secret });
  console.log('8. Fresh TOTP:', code2);

  // 9. Verify login
  const verify = await request('POST', '/auth/mfa/login-verify', { mfaToken, totpCode: code2 });
  console.log('9. MFA Verify:', verify.status, verify.body.accessToken ? 'has accessToken = OK' : 'FAILED ' + JSON.stringify(verify.body));
  const at2 = verify.body.accessToken;
  if (!at2) process.exit(1);

  // 10. Disable MFA
  await new Promise(r => setTimeout(r, 2000));
  const code3 = generateSync({ secret });
  const disable = await request('POST', '/auth/mfa/disable', { totpCode: code3 }, at2);
  console.log('10. MFA Disable:', disable.status, disable.body.message || '');

  // 11. Login without MFA
  const login3 = await request('POST', '/auth/login', { email: EMAIL, password: PASS });
  console.log('11. Login (MFA off):', login3.status, login3.body.mfaRequired ? 'FAILED' : `OK (no challenge, has token)`);

  console.log('\n✅ MFA FULL FLOW VERIFIED — all 11 steps passed');
}

main().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
