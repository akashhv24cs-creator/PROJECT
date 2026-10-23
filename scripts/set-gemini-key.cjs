/**
 * ZENERA TRIPS — Helper CLI script to set Gemini API key in Firestore & functions/.env
 * Usage:
 *   node scripts/set-gemini-key.cjs <YOUR_GEMINI_API_KEY>
 */
const fs = require("fs");
const path = require("path");

const keyArg = process.argv[2];

if (!keyArg || !keyArg.trim()) {
  console.error("\x1b[31m%s\x1b[0m", "Error: Please provide your Gemini API key.");
  console.log("Usage: node scripts/set-gemini-key.cjs <YOUR_GEMINI_API_KEY>");
  process.exit(1);
}

const geminiKey = keyArg.trim();

// 1. Update functions/.env so it is immediately available locally and for functions deployment
const functionsEnvPath = path.join(__dirname, "..", "functions", ".env");
try {
  let envContent = "";
  if (fs.existsSync(functionsEnvPath)) {
    envContent = fs.readFileSync(functionsEnvPath, "utf8");
  }
  
  if (envContent.includes("GEMINI_API_KEY=")) {
    envContent = envContent.replace(/GEMINI_API_KEY=.*/g, `GEMINI_API_KEY=${geminiKey}`);
  } else {
    envContent += `\nGEMINI_API_KEY=${geminiKey}\n`;
  }
  
  fs.writeFileSync(functionsEnvPath, envContent, "utf8");
  console.log("\x1b[32m%s\x1b[0m", "✓ Saved GEMINI_API_KEY to functions/.env");
} catch (err) {
  console.warn("Notice: Could not write to functions/.env:", err.message);
}

// 2. Set key in Firestore collection `system_config/gemini`
async function writeToFirestore() {
  try {
    const admin = require("firebase-admin");
    if (!admin.apps.length) {
      admin.initializeApp({
        projectId: "zenera-trips",
      });
    }
    const db = admin.firestore();
    await db.collection("system_config").doc("gemini").set(
      {
        apiKey: geminiKey,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        provider: "Google Gemini",
      },
      { merge: true }
    );
    console.log("\x1b[32m%s\x1b[0m", "✓ Successfully saved Gemini API key to Firestore: system_config/gemini");
  } catch (err) {
    console.log("\x1b[33m%s\x1b[0m", `Note: Direct Firestore write requires active gcloud/Firebase credentials (${err.message}).`);
    console.log("To set it in Firebase Secret Manager, run:");
    console.log(`  firebase functions:secrets:set GEMINI_API_KEY`);
  }
}

writeToFirestore().then(() => {
  console.log("\nSetup complete! Your Cloud Functions will now use this Gemini key.");
});
