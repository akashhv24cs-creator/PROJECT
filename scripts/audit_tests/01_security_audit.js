import fs from "fs";
import path from "path";

console.log("====================================================");
console.log("AUDIT 1: SECURITY & RULES VERIFICATION");
console.log("====================================================");

const projectRoot = path.resolve(".");
const distAssetsDir = path.join(projectRoot, "dist", "assets");
const firestoreRulesPath = path.join(projectRoot, "firestore.rules");
const chatServicePath = path.join(projectRoot, "src", "services", "chat.service.ts");
const bookingServicePath = path.join(projectRoot, "src", "services", "booking.service.ts");
const functionsIndexPath = path.join(projectRoot, "functions", "index.js");

// 1. Verify firestore.rules
const rulesContent = fs.readFileSync(firestoreRulesPath, "utf8");

function checkRule(name, regex, expected) {
  const match = regex.test(rulesContent);
  console.log(`[RULE CHECK] ${name}: ${match === expected ? "PASS (Rule correctly matches security spec)" : "FAIL"}`);
  return match === expected;
}

// 1a. system_config restricted to isAdmin()
const systemConfigRule = /match\s+\/system_config\/\{configId\}\s*\{\s*allow read:\s*if isAdmin\(\);/s;
checkRule("system_config read is restricted to isAdmin()", systemConfigRule, true);

// 1b. secrets denied completely
const secretsRule = /match\s+\/secrets\/\{secretId\}\s*\{\s*allow read:\s*if false;/s;
checkRule("secrets read is deny-all (allow read: if false)", secretsRule, true);

// 1c. payments unauthenticated write eliminated
const paymentsNullAuth = /match\s+\/payments\/\{paymentId\}[\s\S]*?allow write:\s*if request\.auth == null/s;
checkRule("payments does NOT permit null auth writes", paymentsNullAuth, false);

// 1d. payments create restricted to auth owner
const paymentsCreateAuth = /match\s+\/payments\/\{paymentId\}[\s\S]*?allow create:\s*if isAuth\(\)\s*&&\s*request\.resource\.data\.userId == request\.auth\.uid;/s;
checkRule("payments create strictly checks userId == request.auth.uid", paymentsCreateAuth, true);

// 1e. bookings update restricted to non-sensitive keys only
const bookingsUpdateRestricted = /match\s+\/bookings\/\{bookingId\}[\s\S]*?request\.resource\.data\.diff\(resource\.data\)\.affectedKeys\(\)\s*\.hasOnly\(\['updatedAt',\s*'customerPhone',\s*'tripTime',\s*'time',\s*'customerName',\s*'customerEmail'\]\)/s;
checkRule("bookings update restricts client from modifying status or financial keys", bookingsUpdateRestricted, true);

// 2. Verify chat.service.ts for API key leak
const chatServiceContent = fs.readFileSync(chatServicePath, "utf8");
const hasGetGeminiApiKey = /getGeminiApiKey/.test(chatServiceContent);
const hasCallGeminiDirectly = /callGeminiDirectly/.test(chatServiceContent);
const hasDirectGoogleUrl = /generativelanguage\.googleapis\.com/.test(chatServiceContent);

console.log("\n[CHAT SERVICE CODE AUDIT]");
console.log(`- Contains getGeminiApiKey: ${hasGetGeminiApiKey} (Expected: false)`);
console.log(`- Contains callGeminiDirectly: ${hasCallGeminiDirectly} (Expected: false)`);
console.log(`- Contains direct Google AI API URL: ${hasDirectGoogleUrl} (Expected: false)`);

// 3. Verify dist assets for secrets
console.log("\n[DIST ASSET BUNDLE SCAN]");
let secretsFoundInBundle = false;
if (fs.existsSync(distAssetsDir)) {
  const assetFiles = fs.readdirSync(distAssetsDir).filter(f => f.endsWith(".js"));
  for (const file of assetFiles) {
    const content = fs.readFileSync(path.join(distAssetsDir, file), "utf8");
    if (/AIzaSy[A-Za-z0-9_-]{33}/.test(content)) {
      console.error(`  [CRITICAL LEAK] Google API Key pattern found in ${file}!`);
      secretsFoundInBundle = true;
    }
    if (/order_test_[a-zA-Z0-9_]+/.test(content)) {
      console.error(`  [LEAK] order_test_ pattern found in ${file}!`);
      secretsFoundInBundle = true;
    }
    if (/RAZORPAY_KEY_SECRET/.test(content)) {
      console.error(`  [CRITICAL LEAK] RAZORPAY_KEY_SECRET identifier found in ${file}!`);
      secretsFoundInBundle = true;
    }
  }
  if (!secretsFoundInBundle) {
    console.log(`✓ Scanned ${assetFiles.length} production bundle chunks. Zero API keys, secrets, or test order patterns found!`);
  }
} else {
  console.log("Notice: dist/assets not found, please run build first.");
}

// 4. Verify booking.service.ts for fake order IDs
const bookingServiceContent = fs.readFileSync(bookingServicePath, "utf8");
const hasOrderTest = /order_test_/.test(bookingServiceContent);
console.log("\n[PAYMENT SERVICE CODE AUDIT]");
console.log(`- Contains order_test_ fake ID generation: ${hasOrderTest} (Expected: false)`);

// 5. Verify backend functions ownership checks
const functionsContent = fs.readFileSync(functionsIndexPath, "utf8");
const cancelBookingHasAuthCheck = /exports\.cancelBooking\s*=[\s\S]*?request\.auth\.uid/.test(functionsContent);
const webCancelHasOwnershipCheck = /exports\.webcancelbooking\s*=[\s\S]*?bookingData\.userId === authUid/.test(functionsContent);
const createBookingHasAuthCheck = /exports\.createBooking\s*=[\s\S]*?request\.auth\.uid/.test(functionsContent);

console.log("\n[BACKEND CLOUD FUNCTIONS SECURITY AUDIT]");
console.log(`- cancelBooking validates request.auth: ${cancelBookingHasAuthCheck}`);
console.log(`- webcancelbooking validates booking ownership: ${webCancelHasOwnershipCheck}`);
console.log(`- createBooking validates request.auth: ${createBookingHasAuthCheck}`);

console.log("\n====================================================");
console.log("SECURITY VERIFICATION COMPLETE");
console.log("====================================================");

