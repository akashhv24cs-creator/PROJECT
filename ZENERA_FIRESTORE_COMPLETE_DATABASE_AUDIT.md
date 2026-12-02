# ZENERA TRIPS — COMPLETE FIRESTORE DATABASE STORAGE & DATA PERSISTENCE AUDIT

**Audit Date:** 2026-11-25  
**Project:** Zenera Trips (`zenera-trips`)  
**Workspace:** `d:\ZENERA(FINAL)\PROJECT-main`  
**Firebase Project ID:** `zenera-trips`

---

## ⚠️ IMPORTANT ENVIRONMENT & VERIFICATION LIMITATION

In strict accordance with evidence-based reporting requirements:
1. **Live Production Firestore Access:** **NOT AVAILABLE.** Running `firebase projects:list` returned `Authentication Error: Your credentials are no longer valid. Please run firebase login --reauth`, and no Firebase Admin SDK service account private key file is present in the workspace. Therefore, **0 live production Firestore documents were read or modified**.
2. **Local Firestore Emulator Execution:** **BLOCKED BY RUNTIME.** Executing `firebase emulators:exec --only firestore "node scripts/test_firestore_audit.cjs"` exited with:
   > `Error: firebase-tools no longer supports Java version before 21. Please install a JDK at version 21 or above to get a compatible runtime.`
   The local environment has OpenJDK `17.0.20` and `firebase-tools@15.15.0`.
3. **Code-Level & Mocked Verification Completed:** All frontend services, React components, Cloud Functions (`functions/index.js`), and `firestore.rules` were thoroughly audited at the source-code level. Local Node.js security and workflow simulations (`functions/test_admin_security_audit.js`, `functions/test_cancellation_workflow.js`) and the Vite production build (`npm run build`) were executed after all fixes.

Because live Firestore and Firestore Emulator persistence could not be executed in this environment, **no module is marked `PASS` for live DB verification**; modules with complete Firestore integration are marked `NOT TESTED` (awaiting live/emulator run with JDK 21+ / `firebase login --reauth`), and modules with remaining static/non-Firestore features are marked `PARTIAL`.

---

## 1. Executive Summary & Audit Metrics

| Metric | Count / Result | Notes |
| --- | --- | --- |
| **1. Total Identified Application Modules** | **8** | User Management, Booking, Payment, Cancellation, Fleet, Admin, Customer Support, Other Website Data (AI Chat, Notifications, Packages, Destinations) |
| **2. Total Firestore Collections (Code & Rules)** | **14** | `users`, `bookings`, `payments`, `payments_review`, `notifications`, `pricing_rules`, `destinations`, `fleets`, `drivers`, `chats` (+ `messages` subcollection), `packages`, `system_config`, `secrets`, `idempotency_locks`, `refund_pending_reconcile`, `admin_audit_logs`, `ai_usage` |
| **3. Live Firestore Documents Inspected** | **0** | Live Firestore unreachable (`firebase login --reauth` required) |
| **4. Live Write Operations Verified** | **0** | Emulator blocked by Java 17; code-level write paths audited & fixed |
| **5. Live Read Operations Verified** | **0** | Emulator blocked by Java 17; code-level read paths audited & fixed |
| **6. Live Update Operations Verified** | **0** | Emulator blocked by Java 17; code-level update paths audited & fixed |
| **7. Features Using `localStorage` / `sessionStorage`** | **9** | Listed in Section 4 below |
| **8. Features Using Mock or Hardcoded Data** | **4** | Package reviews (`PackageDetail.jsx`), baseline fallback catalogs (`fleets.ts`, `destinations.js`, `packages.js`) |
| **9. Missing / Broken Firestore Integrations Found** | **5** | Missing `users/{uid}` creation on signup, `PackagesTab` state-only save, `FleetTab` static import, `LogSaleModal` swallowed error, `requestBookingCancellation` silent `localStorage` fallback |
| **10. Database Security / Rules Mismatches Found** | **2** | `users/{uid}` rules rejected `gender`/`dob`/`preferences`/`photoURL`; `notifications` rules blocked customer mark-as-read |
| **11. Data Synchronization Issues Found** | **3** | Admin `FleetTab` vs Firestore `pricing_rules`; Admin `PackagesTab` vs customer pages; silent `localStorage` cancellation state |
| **12. Issues Identified and Fixed** | **7** | All 7 critical code & `firestore.rules` fixes applied in Phase 8 |
| **13. Automated Tests Executed** | **3** | `test_admin_security_audit.js` (12/12 PASS), `test_cancellation_workflow.js` (7/7 PASS), `vite build` (PASS); `test_firestore_audit.cjs` (blocked by Java 17) |
| **14. Remaining Issues Requiring Manual Verification** | **4** | Live Firestore emulator run (JDK 21+), Razorpay webhook/refund live sandbox test, `PackageDetail` reviews & wishlist migration, Contact/Support form persistence |

---

## 2. Module-by-Module Audit & Status

| # | Module | Firestore Collection(s) | Status | Findings & Verification Evidence |
| --- | --- | --- | --- | --- |
| 1 | **User Management** | `users/{uid}` | **NOT TESTED** *(Fixed in code, awaiting live/emulator test)* | **Fixed:** Previously `AuthContext.tsx` / `auth.service.ts` never created `users/{uid}` on registration (`setDoc` missing), and `firestore.rules` rejected `gender`, `dob`, `preferences`, `photoURL`, `fcmToken`. Added `ensureUserProfile()`, switched to `setDoc(..., { merge: true })`, and updated `firestore.rules`. |
| 2 | **Booking Management** | `bookings/{bookingId}` | **NOT TESTED** *(Code-verified, awaiting live/emulator test)* | Bookings created authoritatively via `createBooking` Cloud Function (`Admin SDK` + `idempotency_locks`). Read via `getBookingsByUser`, `onSnapshot`, `getDoc`. Direct client `create`/`delete` blocked by `firestore.rules`. |
| 3 | **Payment Management** | `payments/{bookingId}`, `payments_review/{id}` | **NOT TESTED** *(Code-verified, awaiting live/emulator test)* | Order creation (`createRazorpayOrder`), HMAC verification (`verifyRazorpayPayment`), and `razorpayWebhook` all run server-side in `functions/index.js`. Client `create`/`update` on `payments` strictly denied by `firestore.rules`. |
| 4 | **Cancellation & Refund Management** | `bookings/{bookingId}`, `payments/{bookingId}`, `refund_pending_reconcile/{id}` | **NOT TESTED** *(Fixed in code, awaiting live/emulator test)* | **Fixed:** `requestBookingCancellation` in `booking.service.ts` previously returned `success: true` using `localStorage` even when Cloud Function + Firestore `updateDoc` both failed. Now returns an explicit error if Firestore persistence fails. `approveBookingCancellation` & `rejectBookingCancellation` run server-side with `admin_audit_logs`. |
| 5 | **Fleet Management** | `pricing_rules/{vehicleId}`, `fleets/{id}` | **NOT TESTED** *(Fixed in code, awaiting live/emulator test)* | Customer side reads live `pricing_rules` via `useFleetPricing()`. **Fixed:** Admin `FleetTab.jsx` previously imported static `FLEET_VEHICLES`; updated to use `useFleetPricing()`. |
| 6 | **Admin Management** | `admin_audit_logs`, `bookings`, `users`, `payments`, `packages` | **NOT TESTED** *(Fixed in code, awaiting live/emulator test)* | Admin auth strictly enforced via Firebase Auth Custom Claims (`admin: true`). **Fixed:** `LogSaleModal.jsx` no longer swallows Firestore `addDoc` failures; `PackagesTab.jsx` now persists/loads packages from Firestore `packages` collection. |
| 7 | **Customer Support & Reviews** | None (static links / mock reviews) | **PARTIAL** | Helpline & support use `tel:+919353739983`, `mailto:`, and WhatsApp links (no web contact form). However, `PackageDetail.jsx` displays **hardcoded mock customer reviews & `reviewsCount`** rather than Firestore-backed reviews. |
| 8 | **Other Website Data (Notifications, AI Chat, Packages)** | `notifications`, `chats/{id}/messages`, `ai_usage`, `packages` | **PARTIAL** | **Fixed:** `notifications` `firestore.rules` updated so users can mark their own notifications as read (`read`, `status`, `readAt`). `chats` & `ai_usage` are persisted server-side via `webchatwithzenera`. `PackageDetail.jsx` wishlist (`zenera_wishlist`) remains `localStorage`-only. |

---

## 3. Firestore Collections Inventory (`firestore.rules` & Code)

1. `users/{userId}` — Customer profiles, preferences, contact details (`isOwner` / `isAdmin`).
2. `bookings/{bookingId}` — Outstation reservations, routes, fare ledger, status, cancellation object.
3. `payments/{paymentId}` — Razorpay order/payment IDs, captured amounts, refund status (Server-only writes).
4. `payments_review/{reviewId}` — Flagged/mismatch payments requiring admin review (Admin-read only).
5. `notifications/{notificationId}` — Customer & admin notifications (Customer can mark own non-admin notifications as read).
6. `pricing_rules/{ruleId}` — Authoritative vehicle rates, daily allowance, min km/day (Public read, Admin write).
7. `destinations/{destinationId}` — Travel destinations catalog (Public read, Admin write).
8. `fleets/{fleetId}` — Public vehicle catalog (Public read, Admin write).
9. `packages/{packageId}` — Tour packages catalog (Public read, Admin write — added in Phase 8).
10. `drivers/{driverId}` — Driver records (`isOwner` / `isAdmin`).
11. `chats/{conversationId}` & `messages/{messageId}` — ZenAI assistant conversations (Server-only writes).
12. `system_config/{configId}` & `secrets/{secretId}` — Server/Admin configuration (`secrets` unreadable from client).
13. `idempotency_locks/{lockId}` & `refund_pending_reconcile/{docId}` — Server-only transaction/refund locks.
14. `admin_audit_logs/{logId}` — Immutable admin action logs (Admin-read only, Server-only write).

---

## 4. Browser Storage (`localStorage` / `sessionStorage`) & Hardcoded Data Audit

| Storage Key / Source | Location | Classification | Verdict |
| --- | --- | --- | --- |
| `zenera_theme` | `src/context/ThemeContext.tsx` | UI Preference | **Appropriate** (client theme preference) |
| `zenera_admin_active` | `src/admin/adminAuth.service.js` | Session hint | **Appropriate** (real auth enforced by Firebase Custom Claims) |
| `zenera_app_prompt_dismissed_session`, PWA dismiss | `AppDownloadPrompt.jsx`, `InstallPrompt.jsx` | UI state | **Appropriate** |
| `zenera_selected_city`, `zenera_location_prompted` | `CityTripNavigation.jsx`, `cityTrip.service.ts` | UI/geo cache | **Appropriate** |
| `zenera_guest_booking_draft`, `zenera_checkout_{id}`, `zenera_selected_fleet`, `zenera_selected_stops` | `Book.jsx`, `Checkout.jsx`, `selectedFleet.js`, `Destinations.jsx` | Pre-auth draft / navigation handoff | **Appropriate** (cleared after booking creation/checkout) |
| `zenera_cancellation_requests`, `zenera_cancelled_bookings` | `src/services/booking.service.ts` | Optimistic cache / fallback | **Fixed** — no longer returns fake success if Firestore fails |
| `zenera_wishlist` | `src/pages/PackageDetail.jsx` | Customer wishlist | **Should migrate to Firestore** (`users/{uid}/wishlist` or `preferences`) for cross-device persistence |
| Hardcoded `TOUR_PACKAGES` reviews | `src/pages/PackageDetail.jsx`, `src/data/packages.js` | Mock review counts/cards | **Mock data** — not stored in Firestore |

---

## 5. Issues Identified and Fixed (Phase 8)

1. **Missing User Document Creation on Signup (`src/services/auth.service.ts`, `src/context/AuthContext.tsx`)**
   - Added `ensureUserProfile(user)` called on auth state change so every new Phone OTP or Google Sign-In user gets a `users/{uid}` document in Firestore.
   - Changed `updateUserProfileName` and `updateUserProfileData` from `updateDoc` to `setDoc(..., { merge: true })` with `serverTimestamp()`.
2. **`users/{uid}` Security Rule Allowlist Mismatch (`firestore.rules`)**
   - Added `'uid'`, `'photoURL'`, `'dob'`, `'gender'`, `'preferences'`, `'fcmToken'`, `'status'` to `allow create` and `allow update` field allowlists while keeping `'isAdmin'`, `'isDriver'`, `'role'`, `'createdAt'` strictly immutable by clients.
3. **Customer Notification Mark-As-Read Blocked (`firestore.rules`)**
   - Added `allow update` for authenticated owners of non-admin notifications restricted strictly to `['read', 'status', 'readAt']`.
4. **Admin `FleetTab` Reading Static Data (`src/admin/tabs/FleetTab.jsx`)**
   - Replaced static `FLEET_VEHICLES` import with live `useFleetPricing()` so Admin sees live Firestore `pricing_rules`.
5. **Admin `PackagesTab` Not Persisting to Firestore (`src/admin/tabs/PackagesTab.jsx`, `firestore.rules`)**
   - Added `match /packages/{packageId}` in `firestore.rules` and wired `PackagesTab` to read/write the Firestore `packages` collection.
6. **Silent Firestore Write Failure in `LogSaleModal` (`src/admin/modals/LogSaleModal.jsx`)**
   - Removed the error-swallowing `try/catch` around `addDoc(collection(db, "bookings"), payload)` so failed writes throw and alert the admin instead of faking success.
7. **Silent `localStorage` Success in `requestBookingCancellation` (`src/services/booking.service.ts`)**
   - Removed fake `success: true` return when both the Cloud Function and direct Firestore `updateDoc` fail.

---

## 6. Tests Executed & Results

| Test / Command | Outcome | Scope & Notes |
| --- | --- | --- |
| `node functions/test_admin_security_audit.js` | **PASS (12/12)** | Simulated admin custom claims, role spoofing, idempotency, and rule checks |
| `node functions/test_cancellation_workflow.js` | **PASS (7/7)** | Simulated cancellation request schema, duplicate guard, approval/rejection state transitions |
| `firebase emulators:exec --only firestore "node scripts/test_firestore_audit.cjs"` | **ERROR (Not Executed)** | Blocked by environment: `firebase-tools@15.15.0` requires Java 21+, local JDK is `17.0.20` |
| `npm run build` (`vite build`) | **PASS** | Verifies all modified frontend/admin TypeScript & JSX files compile cleanly |

---

## 7. Remaining Items Requiring Manual / Live Verification

1. **Install JDK 21+ and run the Firestore Emulator Audit Suite:**
   ```bash
   firebase emulators:exec --only firestore "node scripts/test_firestore_audit.cjs"
   ```
2. **Deploy updated `firestore.rules` & verify against live `zenera-trips` project** after running `firebase login --reauth`:
   ```bash
   firebase deploy --only firestore:rules
   ```
3. **Verify live Razorpay webhook & refund flow** in Razorpay Test Mode against deployed Cloud Functions (`createRazorpayOrder`, `verifyRazorpayPayment`, `razorpayWebhook`, `approveBookingCancellation`).
4. **Optional enhancements:** Migrate `zenera_wishlist` (`PackageDetail.jsx`) and package reviews to Firestore if cross-device persistence and user-submitted reviews are desired.
