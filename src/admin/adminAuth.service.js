import { auth, db } from "../config/firebase";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

/**
 * Checks whether an authenticated user possesses administrator privileges.
 * Authoritative verification: Firebase Auth Custom Claims ONLY ({ admin: true } or { role: 'admin' }).
 * Firestore user document fields CANNOT independently grant admin access.
 */
export async function verifyAdminStatus(user) {
  if (!user || !user.uid) return false;

  try {
    // Force token refresh to verify authoritative Firebase Auth Custom Claims
    const tokenResult = await user.getIdTokenResult(true);
    if (tokenResult?.claims?.admin === true || tokenResult?.claims?.role === "admin") {
      return true;
    }
  } catch (claimErr) {
    console.warn("SAFE DIAGNOSTIC LOG — Error checking admin custom claims:", claimErr?.message);
  }

  // Strictly enforce: Firestore user document alone CANNOT grant admin access
  return false;
}

export async function adminLogin(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  const isAdmin = await verifyAdminStatus(credential.user);
  if (!isAdmin) {
    // Immediately sign out unauthorized users
    await signOut(auth);
    throw new Error("ACCESS_DENIED: Your account does not have administrator privileges.");
  }
  return credential.user;
}

export async function adminLogout() {
  await signOut(auth);
  // Clear any cached session flags
  try {
    sessionStorage.removeItem("zenera_admin_active");
  } catch (_) {}
}

