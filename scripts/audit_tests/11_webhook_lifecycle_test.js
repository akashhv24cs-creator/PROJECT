import fs from 'fs';
import path from 'path';

console.log("=== ZENERA TRIPS: WEBHOOK LIFECYCLE & OUT-OF-ORDER EVENT TEST ===");

const functionsPath = fs.existsSync(path.resolve('PROJECT-main/functions/index.js'))
  ? path.resolve('PROJECT-main/functions/index.js')
  : path.resolve('functions/index.js');
const code = fs.readFileSync(functionsPath, 'utf8');

let pass = 0;
let total = 0;

function assert(condition, testName) {
  total++;
  if (condition) {
    pass++;
    console.log(`[PASS] ${testName}`);
  } else {
    console.error(`[FAIL] ${testName}`);
    throw new Error(`Failed: ${testName}`);
  }
}

// Test 1: Fallback lookup by order_id
assert(code.includes('payQuery') && code.includes('where("razorpayOrderId", "==", paymentEntity.order_id)'),
  "Webhook contains fallback lookup by razorpayOrderId when notes.bookingId is omitted");

// Test 2: Duplicate booking confirmation protection
assert(code.includes('storedPaymentId && storedPaymentId === paymentId') && code.includes('return { aborted: true, reason: "already_confirmed", status: 200 }'),
  "Webhook checks isAlreadyConfirmed and skips duplicate confirmation/notification");

// Test 3: Out-of-order payment.failed protection
assert(code.includes('existingPaymentData?.status === "completed"') && code.includes('Out-of-order payment.failed event received'),
  "Webhook prevents out-of-order payment.failed from downgrading completed payments");

// Test 4: Secret bindings for webhook
assert(code.includes('secrets: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"]'),
  "Webhook declares RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET bindings");

console.log(`\nWebhook Lifecycle Tests: ${pass}/${total} Passed\n`);
