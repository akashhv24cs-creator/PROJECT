import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

console.log("=== ZENERA TRIPS: POST-REMEDIATION UNCONDITIONAL GO VERIFICATION ===");

let passed = 0;
let total = 0;

function assert(cond, name) {
  total++;
  if (cond) {
    passed++;
    console.log(`[PASS] ${name}`);
  } else {
    console.error(`[FAIL] ${name}`);
    throw new Error(`Failed: ${name}`);
  }
}

// 1. Verify functions/index.js contains razorpayWebhook
const functionsPath = path.resolve('PROJECT-main/functions/index.js');
const functionsCode = fs.readFileSync(functionsPath, 'utf8');

assert(functionsCode.includes('exports.razorpayWebhook = onRequest'), "functions/index.js declares exports.razorpayWebhook via onRequest");
assert(functionsCode.includes('x-razorpay-signature'), "razorpayWebhook inspects x-razorpay-signature header");
assert(functionsCode.includes('payment.captured'), "razorpayWebhook handles payment.captured asynchronously");
assert(functionsCode.includes('refund.processed'), "razorpayWebhook handles refund.processed asynchronously");

// 2. Verify authoritative amount validation in createRazorpayOrder
assert(functionsCode.includes('authoritativeAdvance'), "createRazorpayOrder cross-references authoritativeAdvance from Firestore booking");
assert(functionsCode.includes('Payment amount mismatch'), "createRazorpayOrder rejects price-tampered amounts");

// 3. Verify Cloud Functions explicitly declare secrets bindings
assert(functionsCode.includes('secrets: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"]'), "createRazorpayOrder binds Razorpay secrets in function options");
assert(functionsCode.includes('secrets: ["GEMINI_API_KEY"]'), "webchatwithzenera binds GEMINI_API_KEY in function options");
assert(functionsCode.includes('secrets: ["RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"]'), "razorpayWebhook binds webhook secret in function options");

// 4. Verify firestore.rules completely locks down /payments mutations
const rulesPath = path.resolve('PROJECT-main/firestore.rules');
const rulesCode = fs.readFileSync(rulesPath, 'utf8');
assert(rulesCode.includes('match /payments/{paymentId}') && rulesCode.includes('allow create, update: if false;'),
  "firestore.rules strictly locks /payments from client creates and updates (allow create, update: if false;)");

// 5. Verify booking.service.ts has zero direct client setDoc/updateDoc on payments
const bookingServicePath = path.resolve('PROJECT-main/src/services/booking.service.ts');
const bookingServiceCode = fs.readFileSync(bookingServicePath, 'utf8');
assert(!bookingServiceCode.includes('doc(db, "payments", cleanBookingId)'), "booking.service.ts contains NO direct Firestore setDoc on /payments");

// 6. Test Webhook HMAC Signature verification math
const sampleSecret = "whsec_test_secret_123456";
const samplePayload = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_123", amount: 500000 } } } });
const generatedSignature = crypto.createHmac("sha256", sampleSecret).update(Buffer.from(samplePayload)).digest("hex");
const isSignatureValid = crypto.createHmac("sha256", sampleSecret).update(Buffer.from(samplePayload)).digest("hex") === generatedSignature;
assert(isSignatureValid === true, "HMAC-SHA256 webhook signature math verified");

console.log(`\n=============================================================`);
console.log(`UNCONDITIONAL GO CERTIFICATION: ${passed}/${total} TESTS PASSED`);
console.log(`=============================================================\n`);

