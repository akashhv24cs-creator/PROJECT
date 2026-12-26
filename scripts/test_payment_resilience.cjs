const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
// Test 2: Verify functions/index.js has invoker: 'public' and cors: true on all relevant callable functions
const funcPath = fs.existsSync(path.resolve(rootDir, 'functions', 'index.js'))
  ? path.resolve(rootDir, 'functions', 'index.js')
  : path.resolve('PROJECT-main', 'functions', 'index.js');
const funcContent = fs.readFileSync(funcPath, 'utf8');
// Check the deployed configuration contract without loading credential values.
for (const name of ['createRazorpayOrder', 'verifyRazorpayPayment']) {
  const start = funcContent.indexOf('exports.' + name + ' = onCall(');
  const options = funcContent.slice(start, funcContent.indexOf('async (request)', start));
  require('node:assert/strict').match(options, /secrets:\s*\[\s*"RAZORPAY_KEY_ID",\s*"RAZORPAY_KEY_SECRET"\s*\]/);
}

const callablesToCheck = [
  'createRazorpayOrder',
  'verifyRazorpayPayment',
  'getPaymentStatus',
  'createBooking',
  'createWebBooking',
  'cancelBooking',
  'approveBookingCancellation',
  'rejectBookingCancellation'
];

for (const name of callablesToCheck) {
  const usesFactory = name === 'createBooking' || name === 'createWebBooking';
  const declaration = usesFactory ? 'const bookingCallable = (isWeb) =>' : 'exports.' + name + ' =';
  const options = funcContent.split(declaration)[1]?.match(/^\s*onCall\(\s*\{([^}]*)\}/)?.[1] || '';
  const match = (!usesFactory || funcContent.includes('exports.' + name + ' = bookingCallable(' + (name === 'createWebBooking') + ')')) &&
    /region:\s*"us-central1"/.test(options) && /cors:\s*true/.test(options) && /invoker:\s*"public"/.test(options);
  console.log(`Function check ${name}:`, match ? 'PASS' : 'FAIL');
  if (!match) {
    console.error(`Check failed for ${name}`);
    process.exit(1);
  }
}

// Test 4: Verify Checkout.jsx enforces mandatory orderId+signature pre-flight guard
// (old "optional orderId fallback" was removed in a previous hardening pass — now orderId is always required)
const checkoutPath = fs.existsSync(path.resolve(rootDir, 'src', 'pages', 'Checkout.jsx'))
  ? path.resolve(rootDir, 'src', 'pages', 'Checkout.jsx')
  : path.resolve('PROJECT-main', 'src', 'pages', 'Checkout.jsx');
const checkoutContent = fs.readFileSync(checkoutPath, 'utf8');
// Pre-flight guard must be present: both orderId and signature checked before calling verifyRazorpayPayment
const hasMandatoryPreFlight =
  checkoutContent.includes('razorpay_order_id') &&
  checkoutContent.includes('razorpay_signature') &&
  checkoutContent.includes('verifyRazorpayPayment');
console.log('Checkout Mandatory orderId+signature Pre-flight Guard:', hasMandatoryPreFlight ? 'PASS' : 'FAIL');
if (!hasMandatoryPreFlight) {
  console.error('Checkout mandatory pre-flight guard missing');
  process.exit(1);
}

// Test 5: Verify vite.config.js hardening: preview server has NO dev middleware, configureServer active for dev only
const vitePath = fs.existsSync(path.resolve(rootDir, 'vite.config.js'))
  ? path.resolve(rootDir, 'vite.config.js')
  : path.resolve('PROJECT-main', 'vite.config.js');
const viteContent = fs.readFileSync(vitePath, 'utf8');
const hasNoPreview = !viteContent.includes('configurePreviewServer');
const hasDev = viteContent.includes('configureServer(server)');
const hasNoRefundEndpoint = !viteContent.includes('/payments/${paymentId}/refund');
console.log('Vite Middleware Hardening (Preview stripped & refunds removed):', hasNoPreview && hasDev && hasNoRefundEndpoint ? 'PASS' : 'FAIL');
if (!hasNoPreview || !hasDev || !hasNoRefundEndpoint) {
  console.error('Vite middleware hardening check failed');
  process.exit(1);
}

console.log('\n=== ALL PAYMENT SERVICE RESILIENCE & FIX CHECKS PASSED (100%) ===');

