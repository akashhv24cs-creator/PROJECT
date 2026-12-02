# ZENERA TRIPS — LIVE FIRESTORE DATABASE VERIFICATION REPORT

**Verification Date:** 2026-11-25  
**Target Firebase Project:** `zenera-trips` (`Project Number: 243946186771`)  
**Firestore Database:** `projects/zenera-trips/databases/(default)`  
**Authenticated Firebase CLI Account:** `akashhv24cs@rnsit.ac.in`

---

## 1. Executive Summary & Access Limitations

All checks were executed strictly via documented, sanctioned Firebase CLI and Firebase Web SDK paths without modifying or deleting any production data.

### What Was Directly Verified on Live `zenera-trips`
1. **Firebase CLI Authentication & Active Project:**
   - `firebase login:list` → `Logged in as akashhv24cs@rnsit.ac.in` (**PASS**)
   - `firebase use` → `zenera-trips` (**PASS**)
   - `firebase projects:list` → `zenera-trips (current)` listed among 6 projects (**PASS**)
2. **Firestore Database Existence:**
   - `firebase firestore:databases:list --project zenera-trips` → Confirmed `projects/zenera-trips/databases/(default)` exists (**PASS**).
3. **Deployed Cloud Functions Inventory (`firebase functions:list --project zenera-trips`):**
   - Succeeded and confirmed live functions in `us-central1` and `asia-south1`, including `onUserCreated` (`user.create` trigger), `createRazorpayOrder`, `verifyRazorpayPayment`, `webcancelbooking`, `webchatwithzenera`, `acknowledgeSos`, `uploadKycDocuments`, `verifyBookingPayment`, `verifyEnquiryPayment`, etc.

### What Blocked Live Document Inspection & CRUD Testing
1. **Firestore Control/Data API Permission (`403`):**
   - `firebase firestore:locations --project zenera-trips` returned:
     `HTTP Error: 403, The caller does not have permission`
   - `gcloud` CLI is not installed and `GOOGLE_APPLICATION_CREDENTIALS` is not set (`ADC=`), so no Firebase Admin SDK / service account credentials are available to inspect private collections (`users`, `bookings`, `payments`, etc.).
2. **Live `firestore.rules` Rejected Unauthenticated Web SDK Reads (`permission-denied`):**
   - Probing live `zenera-trips` via the Firebase Web SDK returned `permission-denied` for **all 6 probed collections**: `pricing_rules`, `destinations`, `fleets`, `packages`, `users`, and `bookings`.
3. **Live `getFleetPricing` Cloud Function Returned `403 Forbidden`:**
   - `POST https://us-central1-zenera-trips.cloudfunctions.net/getFleetPricing` returned `403 Forbidden — Your client does not have permission to get URL /getFleetPricing from this server`.

Because live document inspection and authenticated CRUD writes could not be executed through sanctioned paths without Admin SDK / IAM Firestore viewer credentials or a test user token, **document counts and CRUD write tests are honestly reported as `NOT TESTED` (or `FAIL` where live unauthenticated public reads failed)** — zero figures have been fabricated.

---

## 2. Live Collection Inspection Results

| Collection | Exists (Live Verified?) | Actual Doc Count | Live Web SDK Unauthenticated Probe | Status | Notes / Observed Discrepancies |
| --- | --- | --- | --- | --- | --- |
| `pricing_rules` | Unknown (403 / denied) | Not accessible | `ERR permission-denied` | **FAIL** *(Public read blocked)* | Local `firestore.rules` specifies `allow read: if true;`, but live `zenera-trips` denied unauthenticated read. Guests fall back to hardcoded `BASELINE_FLEET_VEHICLES`. |
| `destinations` | Unknown (403 / denied) | Not accessible | `ERR permission-denied` | **FAIL** *(Public read blocked)* | Local `firestore.rules` specifies `allow read: if true;`, but live `zenera-trips` denied unauthenticated read. |
| `fleets` | Unknown (403 / denied) | Not accessible | `ERR permission-denied` | **FAIL** *(Public read blocked)* | Local `firestore.rules` specifies `allow read: if true;`, but live `zenera-trips` denied unauthenticated read. |
| `packages` | Unknown (403 / denied) | Not accessible | `ERR permission-denied` | **FAIL** *(Public read blocked)* | Local `firestore.rules` was updated in Phase 8 to add `packages`, not yet deployed to live `zenera-trips`. |
| `users` | Unknown (403 / denied) | Not accessible | `ERR permission-denied` *(Expected)* | **NOT TESTED** | Protected by auth rules; requires Admin SDK or authenticated user session to inspect. Note: `onUserCreated` trigger is deployed on `zenera-trips`. |
| `bookings` | Unknown (403 / denied) | Not accessible | `ERR permission-denied` *(Expected)* | **NOT TESTED** | Protected by auth rules; requires Admin SDK or owner auth token. |
| `payments` | Unknown (403 / denied) | Not accessible | Not probed (admin/owner only) | **NOT TESTED** | Requires Admin SDK / owner auth token. |
| `payments_review` | Unknown | Not accessible | — | **NOT TESTED** | Admin read only. |
| `notifications` | Unknown | Not accessible | — | **NOT TESTED** | Requires Admin SDK / owner auth token. |
| `drivers` | Unknown | Not accessible | — | **NOT TESTED** | Requires Admin SDK / driver auth token. |
| `chats` | Unknown | Not accessible | — | **NOT TESTED** | Requires Admin SDK / owner auth token. |
| `system_config` | Unknown | Not accessible | — | **NOT TESTED** | Admin only. |
| `secrets` | Unknown | Not accessible | — | **NOT TESTED** | Server-only (`allow read: if false`). |
| `idempotency_locks` | Unknown | Not accessible | — | **NOT TESTED** | Server-only (`allow read, write: if false`). |
| `refund_pending_reconcile` | Unknown | Not accessible | — | **NOT TESTED** | Server-only (`allow read, write: if false`). |
| `admin_audit_logs` | Unknown | Not accessible | — | **NOT TESTED** | Admin read only. |
| `ai_usage` | Unknown | Not accessible | — | **NOT TESTED** | Server-only. |

---

## 3. Live Read / Write / Update / Delete Verification

| Operation | Target | Status | Result / Blocker |
| --- | --- | --- | --- |
| Read public fleet catalog (`pricing_rules`) | Live `zenera-trips` Web SDK | **FAIL** | `permission-denied` — live deployed rules appear stricter than local `firestore.rules`. |
| Call public `getFleetPricing` Cloud Function | `us-central1-zenera-trips.cloudfunctions.net` | **FAIL** | `403 Forbidden` (Cloud Run / Functions invoker IAM blocks unauthenticated HTTP call). |
| Create / Read / Update / Delete test `users/{uid}` | Live `zenera-trips` | **NOT TESTED** | No test user auth token or Admin SDK ADC available in CLI environment. |
| Create / Read / Update test `bookings/{id}` | Live `zenera-trips` | **NOT TESTED** | Requires authenticated test user + Admin SDK / Cloud Function access. |
| Customer & Admin Synchronization | Live `zenera-trips` | **NOT TESTED** | Blocked by lack of Admin SDK / Firestore viewer permissions (`403` on CLI account). |

---

## 4. Critical Live Issues Discovered

1. **Live `firestore.rules` vs Local `firestore.rules` Drift (`FAIL` for public catalog reads):**
   - Local `firestore.rules` allows `allow read: if true` on `pricing_rules`, `destinations`, `fleets`, and `packages`.
   - Live `zenera-trips` returned `permission-denied` for all 4 collections when queried without authentication. This means **live guest visitors cannot read Firestore `pricing_rules`** and fall back to hardcoded `BASELINE_FLEET_VEHICLES` (which explains why newly added Firestore fleets may not appear for unauthenticated visitors on the live site).
2. **Live `getFleetPricing` Returns `403 Forbidden`:**
   - The fallback Cloud Function `getFleetPricing` in `src/services/fleet.service.ts` cannot be invoked by unauthenticated visitors if Cloud Functions v2/Run IAM requires authentication (`allUsers` invoker missing).
3. **CLI Account Lacks Direct Firestore Data Viewer Role (`403`):**
   - `akashhv24cs@rnsit.ac.in` can list the project, list the `(default)` database, and list Cloud Functions, but receives `HTTP Error: 403, The caller does not have permission` on Firestore REST/locations operations.
4. **Deployed Backend Functions Not in Local `functions/index.js`:**
   - `firebase functions:list` showed functions such as `onUserCreated`, `verifyEnquiryPayment`, `acknowledgeSos`, and `uploadKycDocuments` deployed on `zenera-trips` that are not present in local `functions/index.js`, indicating another codebase (e.g., mobile/external backend) also deploys to `zenera-trips`.

---

## 5. Required Actions to Complete Live Verification

1. **Deploy Updated `firestore.rules`:**
   ```bash
   firebase deploy --only firestore:rules --project zenera-trips
   ```
   *(Verify first that deploying local `firestore.rules` does not overwrite rules needed by the mobile app functions like `sos` / `enquiries` if any exist in the currently deployed ruleset — inspect current rules in Firebase Console → Firestore → Rules before deploying!)*
2. **Enable Public Read for `getFleetPricing` (if used by guests):**
   - Ensure Cloud Run / Cloud Functions invoker allows `allUsers` on `getFleetPricing` (or ensure `pricing_rules` has `allow read: if true` in live `firestore.rules`).
3. **Grant Firestore Read/Admin Access or Provide Dedicated Test Credentials:**
   - To inspect live collections and run live CRUD tests on dedicated test records, either:
     - Grant `Cloud Datastore Viewer` / `Firebase Admin` IAM role to `akashhv24cs@rnsit.ac.in` and set up `gcloud auth application-default login`, **or**
     - Provide a dedicated test Firebase Auth account (email/password or custom token) for running non-destructive CRUD verification against `zenera-trips`.
