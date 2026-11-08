/**
 * ZENERA TRIPS: Trusted Administrator Custom Claims CLI
 * 
 * Secure backend tool to grant, revoke, and inspect authoritative administrator
 * custom claims ({ admin: true, role: 'admin' }) via Firebase Admin SDK.
 * 
 * Usage:
 *   node scripts/manage_admin_claim.js grant <USER_UID>
 *   node scripts/manage_admin_claim.js revoke <USER_UID>
 *   node scripts/manage_admin_claim.js get <USER_UID>
 */

const admin = require("firebase-admin");

if (!admin.apps.length) {
  // Uses GOOGLE_APPLICATION_CREDENTIALS or default environment credentials
  admin.initializeApp();
}

async function main() {
  const [,, action, uid] = process.argv;

  if (!action || !uid) {
    console.log("Usage: node scripts/manage_admin_claim.js <grant|revoke|get> <USER_UID>");
    process.exit(1);
  }

  const cleanUid = uid.trim();

  try {
    const user = await admin.auth().getUser(cleanUid);
    console.log(`User found: ${user.email || user.uid} (UID: ${user.uid})`);

    if (action === "grant") {
      const claims = { ...(user.customClaims || {}), admin: true, role: "admin" };
      await admin.auth().setCustomUserClaims(cleanUid, claims);
      console.log(`✓ SUCCESS: Administrator privileges granted to ${user.email || cleanUid}`);
      console.log("Current Claims:", claims);
    } else if (action === "revoke") {
      const claims = { ...(user.customClaims || {}) };
      delete claims.admin;
      delete claims.role;
      await admin.auth().setCustomUserClaims(cleanUid, claims);
      console.log(`✓ SUCCESS: Administrator privileges revoked for ${user.email || cleanUid}`);
      console.log("Current Claims:", claims);
    } else if (action === "get") {
      console.log("Current Claims:", user.customClaims || "No custom claims set.");
    } else {
      console.error(`Unknown action: ${action}. Use 'grant', 'revoke', or 'get'.`);
    }
  } catch (err) {
    console.error("Error managing claims:", err.message);
    process.exit(1);
  }
}

main();

