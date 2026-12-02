const fs = require('fs');
const path = require('path');

console.log('====================================================');
console.log('ZENERA TRIPS — LIVE RAZORPAY GATEWAY VERIFICATION');
console.log('====================================================');

const projectRoot = path.resolve(__dirname, '..');
const frontendEnvPath = path.resolve(projectRoot, '.env');
const functionsEnvPath = path.resolve(projectRoot, 'functions', '.env');

function parseEnv(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const content = fs.readFileSync(filePath, 'utf8');
  const vars = {};
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx !== -1) {
        const key = trimmed.slice(0, eqIdx).trim();
        const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
        if (key) vars[key] = val;
      }
    }
  }
  return vars;
}

const frontendEnv = parseEnv(frontendEnvPath);
const functionsEnv = parseEnv(functionsEnvPath);

const viteKeyId = frontendEnv.VITE_RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '';
const backendKeyId = functionsEnv.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || '';
const backendSecret = functionsEnv.RAZORPAY_KEY_SECRET || process.env.RAZORPAY_KEY_SECRET || '';
const webhookSecret = functionsEnv.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_WEBHOOK_SECRET || '';

console.log('\n[1. CREDENTIAL DETECTION & SEPARATION]');
console.log(`- Frontend VITE_RAZORPAY_KEY_ID : ${viteKeyId ? viteKeyId.slice(0, 12) + '...' : '[NOT CONFIGURED]'}`);
console.log(`- Backend RAZORPAY_KEY_ID        : ${backendKeyId ? backendKeyId.slice(0, 12) + '...' : '[NOT CONFIGURED]'}`);
console.log(`- Backend RAZORPAY_KEY_SECRET    : ${backendSecret ? '[CONFIGURED - ' + backendSecret.length + ' chars]' : '[NOT CONFIGURED]'}`);
console.log(`- Backend RAZORPAY_WEBHOOK_SECRET: ${webhookSecret ? '[CONFIGURED - ' + webhookSecret.length + ' chars]' : '[NOT CONFIGURED - Awaiting Webhook Registration]'}`);

// Check secret leakage in frontend
const frontendSecretLeak = frontendEnv.RAZORPAY_KEY_SECRET;
if (frontendSecretLeak) {
  console.error('\n[CRITICAL ERROR] RAZORPAY_KEY_SECRET is present in frontend .env! Remove it immediately.');
  process.exit(1);
} else {
  console.log('✓ Security check passed: Backend Key Secret is NOT exposed in frontend .env');
}

// Mode check
const isLiveMode = backendKeyId.startsWith('rzp_live_') && viteKeyId.startsWith('rzp_live_');
const isTestMode = backendKeyId.startsWith('rzp_test_');

if (isLiveMode) {
  console.log('\n[MODE]: *** LIVE PRODUCTION MODE DETECTED (rzp_live_*) ***');
} else if (isTestMode) {
  console.log('\n[MODE]: SANDBOX TEST MODE DETECTED (rzp_test_*)');
} else {
  console.log('\n[MODE]: UNKNOWN OR PLACEHOLDER KEYS');
}

if (!backendKeyId || !backendSecret) {
  console.error('\n[FAIL] Razorpay credentials missing. Please configure functions/.env and PROJECT-main/.env.');
  process.exit(1);
}

// Key matching check
if (viteKeyId !== backendKeyId) {
  console.warn(`\n[WARNING] Frontend Key ID (${viteKeyId.slice(0, 12)}...) does not match Backend Key ID (${backendKeyId.slice(0, 12)}...)`);
} else {
  console.log('✓ Key ID alignment: Frontend and Backend Key IDs match perfectly');
}

// Perform Live Gateway Authentication Ping
async function testGatewayConnectivity() {
  console.log('\n[2. RAZORPAY REST API AUTHENTICATION & CONNECTIVITY PING]');
  const authHeader = Buffer.from(`${backendKeyId}:${backendSecret}`).toString('base64');
  
  try {
    const res = await fetch('https://api.razorpay.com/v1/payments?count=1', {
      headers: {
        Authorization: `Basic ${authHeader}`,
      },
    });

    const data = await res.json();

    if (!res.ok) {
      console.error('  [FAIL] Razorpay API Rejected Credentials!');
      console.error('  Status:', res.status);
      console.error('  Error:', data.error?.description || data.error || data);
      return false;
    }

    console.log('  [PASS] Razorpay API authenticated successfully!');
    console.log(`  Merchant connection verified. HTTP ${res.status} OK.`);
    
    // Test Order Creation
    console.log('\n[3. ORDER CREATION VALIDATION]');
    const testReceipt = 'test_diag_' + Date.now().toString().slice(-8);
    const orderPayload = {
      amount: 100, // 100 paise = ₹1.00
      currency: 'INR',
      receipt: testReceipt,
      notes: {
        testPurpose: 'Live Diagnostic Connectivity Test',
        platform: 'Zenera Trips',
      },
    };

    const orderRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${authHeader}`,
      },
      body: JSON.stringify(orderPayload),
    });

    const orderData = await orderRes.json();
    if (!orderRes.ok) {
      console.error('  [FAIL] Failed to create validation order:', orderData.error?.description || orderData);
      return false;
    }

    console.log('  [PASS] Razorpay order created successfully!');
    console.log(`  Order ID : ${orderData.id}`);
    console.log(`  Amount   : ₹${orderData.amount / 100} (${orderData.currency})`);
    console.log(`  Status   : ${orderData.status}`);
    console.log(`  Receipt  : ${orderData.receipt}`);
    console.log('\n====================================================');
    console.log(isLiveMode 
      ? 'GATEWAY STATUS: READY FOR CONTROLLED REAL-MONEY TEST'
      : 'GATEWAY STATUS: TEST CREDENTIALS OPERATIONAL (Awaiting Live Keys)');
    console.log('====================================================');
    return true;
  } catch (err) {
    console.error('  [FAIL] Network or execution error while connecting to Razorpay:', err.message);
    return false;
  }
}

testGatewayConnectivity().then((success) => {
  if (!success) {
    process.exit(1);
  }
});
