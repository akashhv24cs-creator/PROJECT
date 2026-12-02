# ZENERA TRIPS — FINAL DATABASE PERSISTENCE VERIFICATION REPORT

**Verification Date:** 2026-11-25  
**Target Firebase Project:** `zenera-trips` (Verified via `http://localhost:4173` production build against live backend)  
**Scope:** Non-destructive live persistence verification. Zero backend modifications, zero Packages testing, zero real payments/refunds/cancellations, and zero production data mutations.

---

## 1. Executive Summary & Overall Statuses

| Module | Operation | Status | Evidence & Notes |
| --- | --- | --- | --- |
| **1. User Data** | Profile retrieval & refresh persistence (`/profile`) | **PASS** | Retrieved real `users/{uid}` fields (`Name`, `Phone`, `Gender`, `DOB`, `Email`, `Member Since: 9 Apr 2026`, `Preferences: Innova Crysta`) and persisted across page reload. |
| **1. User Data** | New user registration / profile write mutation / logout-login | **NOT TESTED** | Not executed on the live signed-in customer session to preserve existing production user data and session state. |
| **2. Booking Data** | Booking history & single-booking retrieval + refresh (`/bookings`, `/bookings/:id`) | **PASS** | Retrieved **20 real Firestore bookings** (`16` upcoming, `4` cancelled) via `getBookingsByUser`; `#u1OH2DLV4K6ros6SUriO` (`Bangalore → Coorg`, `Sedan`, `CONFIRMED`) persisted across reload. |
| **2. Booking Data** | New booking creation & checkout write | **NOT TESTED** | Not executed to avoid creating unwanted live production bookings. |
| **3. Payment Data** | Direct `payments` collection read (`subscribeToBookingPayments`) | **BLOCKED** *(Client permission-denied)* | `subscribeToBookingPayments` failed with `FirebaseError: Missing or insufficient permissions` on `/bookings/:id` and `BookingDetailsDrawer`. |
| **3. Payment Data** | Test payment execution (Razorpay Test Mode) | **NOT TESTED** | Not executed (no live test-transaction session). |
| **4. Cancellation Data** | Persisted cancellation record retrieval (`/bookings/LCdjbEVlvhESlxfp0Y4o`) | **PASS** | Verified persisted `CANCELLED` status, timestamp (`14/11/2026, 1:52:55 pm`), and reason (`Change in travel plans`). |
| **4. Cancellation Data** | Live cancellation submission & admin approve/reject | **BLOCKED / NOT TESTED** | Preserved production data; admin approval requires admin custom-claim credentials. |
| **5. Refund Data** | Persisted refund status & ledger retrieval (`/bookings/:id`, `/refund`) | **PASS** *(with UI discrepancy)* | Verified persisted `Refund Status: PROCESSING`, `Processed on: 14 Nov 2026`, `Net Refund Amount: ₹0`, `Policy Bracket: Standard Terms`. |
| **6. Fleet & Destinations** | Authenticated fleet retrieval (`/fleets`) | **PASS** | All **11** Firestore `pricing_rules` vehicles loaded cleanly with `0` console errors in the signed-in session. |
| **6. Fleet & Destinations** | Unauthenticated guest read (`pricing_rules`, `destinations`) | **FAIL** | Live `firestore.rules` returned `permission-denied` for unauthenticated reads (handled via explicit frontend fallback). |
| **6. Admin Data** | Live Admin Dashboard (`/admin`) persistence & stats | **BLOCKED** | `/admin` enforces `Zenera Control Center` login (`admin: true` custom claims required); no admin credentials available. |

---

## 2. Detailed Evidence Observed (Non-PII)

### A. User Data (`/profile`)
- **Verified Persisted Fields:** Full Name, Verified OTP Mobile Number, Gender, Date of Birth, Email Address, Account Type (`Customer Account`), Member Since (`9 Apr 2026`), `VERIFIED TRAVELER` badge, and Preferences (`Innova Crysta (6+1 / 7+1 Seats) — ₹19/km`, 4 notification toggles).
- **Account Summary Metrics (Live Sync):** `20` Total Reservations, `16` Upcoming Trips, `0` Completed Journeys, `4` Cancelled Bookings, `₹4,97,126` Total Spent.
- **Refresh Persistence:** Reloading `/profile` preserved all profile fields and Account Summary totals.

### B. Booking Data (`/bookings` & `/bookings/u1OH2DLV4K6ros6SUriO`)
- **List Retrieval:** `/bookings` loaded `All Bookings (20)`, `Upcoming (16)`, `Completed (0)`, `Cancelled (4)` via `getBookingsByUser` Cloud Function fallback after `onSnapshot` hit `Missing or insufficient permissions`.
- **Single Booking Persistence:** `/bookings/u1OH2DLV4K6ros6SUriO` loaded and survived reload with:
  - `Booking ID`: `#u1OH2DLV4K6ros6SUriO`
  - `Route`: `Bangalore` → `Coorg`
  - `Fleet`: `Sedan` (`4+1 Seats`)
  - `Schedule`: `Sun, 1 Nov, 2026` `05:30 am` → `Wed, 4 Nov, 2026` (`3 Days`)
  - `Status`: `CONFIRMED`
  - `Payment Status`: `PAYMENT PENDING` (`Advance Paid: ₹0`, `Balance Due: ₹23,620`)

### C. Cancellation & Refund Data (`/bookings/LCdjbEVlvhESlxfp0Y4o` & `/refund`)
- **Persisted Cancellation Fields:** `Status: CANCELLED`, `Cancelled on 14/11/2026, 1:52:55 pm`, `Reason: Change in travel plans`.
- **Persisted Refund Fields:** `Refund Status: PROCESSING` (`Processed on: 14 Nov 2026, 01:52 pm`), `Net Refund Amount: ₹0`, `Policy Bracket: Standard Terms`.
- **Refund Tracker (`/refund`):** `Cancellation ID: CNCL-FP0Y4O`, Step `2 of 4` (`In Review / Refund Processing`), `Total Booking Fare: ₹8,300`, `Advance Deposit Paid Online: ₹2,075`, `Deductions: - ₹2,075`, `Net Refundable: ₹0`.

---

## 3. Data Synchronization & Remaining Issues Discovered

1. **`subscribeToBookingPayments` Blocked by Live `firestore.rules` (`BLOCKED`):**
   - Both `BookingDetailsDrawer` and `BookingDetailPage` logged `subscribeToBookingPayments error: FirebaseError: Missing or insufficient permissions.` when reading `payments` directly from the client SDK.
   - As a result, `/bookings/:id` cannot display the live `payments/{bookingId}` Razorpay transaction record and relies on booking-level fallback fields.
2. **Fare & Field Discrepancies Across Booking Views:**
   - For `#u1OH2DLV4K6ros6SUriO`, `BookingDetailsDrawer` displayed `Estimated Total Fare: ₹9,907` whereas `BookingDetailPage` displayed `TOTAL PACKAGE FARE: ₹23,620`.
   - For `#LCdjbEVlvhESlxfp0Y4o`, `BookingDetailPage` displayed `Reason: Change in travel plans` and `Advance Paid: ₹0`, whereas `CancellationRefund` (`/refund`) displayed `Reason: Customer requested cancellation via web portal`, `Advance Deposit Paid Online: ₹2,075`, and fallback ref `RZP-LXFP0Y4O`.
3. **Unauthenticated Public Catalog Reads (`FAIL` on Live Rules):**
   - `pricing_rules` and `destinations` remain inaccessible to unauthenticated guests on live `zenera-trips` (`permission-denied`), though authenticated users receive all 11 live fleets cleanly.
4. **Admin Dashboard (`/admin`) Verification (`BLOCKED`):**
   - Protected by Firebase Auth custom claims (`admin: true`); could not be verified without admin login credentials.
