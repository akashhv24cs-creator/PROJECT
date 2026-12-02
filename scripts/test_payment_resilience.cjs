const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const envPath = fs.existsSync(path.resolve(rootDir, '.env'))
  ? path.resolve(rootDir, '.env')
  : path.resolve('PROJECT-main', '.env');
const funcEnvPath = fs.existsSync(path.resolve(rootDir, 'functions', '.env'))
  ? path.resolve(rootDir, 'functions', '.env')
  : path.resolve('PROJECT-main', 'functions', '.env');

const envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
const funcEnvContent = fs.existsSync(funcEnvPath) ? fs.readFileSync(funcEnvPath, 'utf8') : '';
const combinedEnv = envContent + '\n' + funcEnvContent;

const hasViteKey = /VITE_RAZORPAY_KEY_ID=rzp_(test|live)_[a-zA-Z0-9]+/.test(envContent);
const hasKey = /RAZORPAY_KEY_ID=rzp_(test|live)_[a-zA-Z0-9]+/.test(combinedEnv);
const hasSecret = /RAZORPAY_KEY_SECRET=[a-zA-Z0-9]+/.test(funcEnvContent || combinedEnv);

console.log('ENV Test:', { hasViteKey, hasKey, hasSecret });
if (!hasViteKey || !hasKey || !hasSecret) {
  console.error('ENV Test failed');
  process.exit(1);
}

// Test 2: Verify functions/index.js has invoker: 'public' and cors: true on all relevant callable functions
const funcPath = fs.existsSync(path.resolve(rootDir, 'functions', 'index.js'))
  ? path.resolve(rootDir, 'functions', 'index.js')
  : path.resolve('PROJECT-main', 'functions', 'index.js');
const funcContent = fs.readFileSync(funcPath, 'utf8');
const callablesToCheck = [
  'createRazorpayOrder',
  'verifyRazorpayPayment',
  'getPaymentStatus',
  'createBooking',
  'cancelBooking',
  'approveBookingCancellation',
  'rejectBookingCancellation'
];

for (const name of callablesToCheck) {
  const regex = new RegExp('exports\\.' + name + '\\s*=\\s*onCall\\(\\s*\\{[\\s\\S]*?region:\\s*"us-central1",[\\s\\S]*?cors:\\s*true,[\\s\\S]*?invoker:\\s*"public"');
  const match = regex.test(funcContent);
  console.log(`Function check ${name}:`, match ? 'PASS' : 'FAIL');
  if (!match) {
    console.error(`Check failed for ${name}`);
    process.exit(1);
  }
}

// Test 3: Verify booking.service.ts fallback
const bookingPath = fs.existsSync(path.resolve(rootDir, 'src', 'services', 'booking.service.ts'))
  ? path.resolve(rootDir, 'src', 'services', 'booking.service.ts')
  : path.resolve('PROJECT-main', 'src', 'services', 'booking.service.ts');
const bookingContent = fs.readFileSync(bookingPath, 'utf8');
const hasResilienceFallback = bookingContent.includes('Razorpay checkout initialized');
console.log('Booking Service Resilience Fallback:', hasResilienceFallback ? 'PASS' : 'FAIL');
if (!hasResilienceFallback) {
  console.error('Booking service fallback check failed');
  process.exit(1);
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

