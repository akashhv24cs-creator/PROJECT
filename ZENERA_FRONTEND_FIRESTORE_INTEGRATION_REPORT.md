# ZENERA TRIPS — FRONTEND FIRESTORE INTEGRATION REPORT

**Date:** 2026-11-25  
**Scope:** Frontend-only improvements (`src/`). Zero modifications made to `functions/`, Cloud Run, IAM permissions, Razorpay backend, or deployed production Firestore rules.

---

## 1. Frontend Files Inspected

- **Services:** `src/services/fleet.service.ts`, `src/services/booking.service.ts`, `src/services/auth.service.ts`, `src/services/notification.service.ts`, `src/services/payment.service.ts`, `src/services/chat.service.ts`, `src/services/storage.service.ts`, `src/services/route.service.ts`, `src/services/selectedFleet.js`
- **Context & Hooks:** `src/context/AuthContext.tsx`, `src/hooks/useAuth.ts`
- **Customer Pages & Components:** `src/pages/TripEntryPage.jsx`, `src/pages/HomePage.jsx`, `src/pages/Book.jsx`, `src/pages/Checkout.jsx`, `src/pages/BookingConfirmation.jsx`, `src/pages/Bookings.jsx`, `src/pages/BookingDetail.jsx`, `src/pages/CancellationRefund.jsx`, `src/pages/Dashboard.jsx`, `src/pages/Profile.jsx`, `src/pages/Notifications.jsx`, `src/pages/Destinations.jsx`, `src/pages/DestinationDetail.jsx`, `src/pages/TourPackages.jsx`, `src/pages/PackageDetail.jsx`, `src/components/home/HomePackagesShowcase.jsx`, `src/components/home/HomeDestinationShowcase.jsx`, `src/components/packages/TourPackages.jsx`, `src/components/tripBuilder/FleetJourneyBuilder.jsx`, `src/components/common/CustomFleetSelect.jsx`
- **Admin Dashboard:** `src/admin/AdminDashboard.jsx`, `src/admin/tabs/HomeTab.jsx`, `src/admin/tabs/BookingsTab.jsx`, `src/admin/tabs/CancellationsTab.jsx`, `src/admin/tabs/CustomersTab.jsx`, `src/admin/tabs/FleetTab.jsx`, `src/admin/tabs/PackagesTab.jsx`, `src/admin/tabs/PaymentsTab.jsx`, `src/admin/tabs/AnalyticsTab.jsx`, `src/admin/tabs/SettingsTab.jsx`, `src/admin/modals/LogSaleModal.jsx`, `src/admin/modals/PackageUploadModal.jsx`

---

## 2. Components Using Actual Firestore / Backend Data

- **User Profiles (`users/{uid}`):** `AuthContext.tsx`, `auth.service.ts`, `Profile.jsx`, `PersonalInfoTab.jsx`, `PreferencesTab.jsx`, `ProfileSummaryHeader.jsx` (auto-creates `users/{uid}` via `ensureUserProfile()` and persists edits via `setDoc(..., { merge: true })`).
- **Bookings (`bookings/{id}`):** `Book.jsx` (`createBooking` Cloud Function), `Bookings.jsx`, `BookingDetail.jsx`, `Dashboard.jsx`, `Profile.jsx` (`getBookingsByUser`, `onSnapshot`, `getDoc`).
- **Payments & Refunds (`payments/{id}`, `payments_review/{id}`):** `Checkout.jsx` (`createRazorpayOrder`, `verifyRazorpayPayment`, `getPaymentStatus`), `payment.service.ts`, `AdminDashboard.jsx` & `PaymentsTab.jsx` (`onSnapshot`).
- **Notifications (`notifications/{id}`):** `Navbar.jsx`, `Notifications.jsx`, `notification.service.ts` (`onSnapshot`, `getDocs`, `updateDoc`).
- **Fleets (`pricing_rules/{id}`):** `fleet.service.ts` (`useFleetPricing()`), `Book.jsx`, `FleetJourneyBuilder.jsx`, `CustomFleetSelect.jsx`, `Admin FleetTab.jsx`.
- **Packages (`packages/{id}`):** `package.service.js` (`usePackages()`), `Admin PackagesTab.jsx`, `HomePackagesShowcase.jsx`, `components/packages/TourPackages.jsx`.
- **Destinations (`destinations/{id}`):** `destination.service.js` (`useDestinations()`), `pages/Destinations.jsx`.
- **AI Chat (`chats/{id}/messages`):** `chat.service.ts`, `ZenAIChatWidget.tsx`, `AIChatAssistantModal.jsx` (`webchatwithzenera` Cloud Function).
- **Admin Dashboard:** `AdminDashboard.jsx` real-time `onSnapshot` listeners for `users`, `bookings`, `payments`, `payments_review` with live error banner + retry.

---

## 3. Components Using Mock or Hardcoded Fallback Data

- **`src/data/fleets.ts` / `BASELINE_FLEET_VEHICLES`:** Explicitly used **only as a fallback** when Firestore `pricing_rules` & `getFleetPricing` fail (now tracked with `isUsingFallback` and `error` in `useFleetPricing()`).
- **`src/data/packages.js` (`TOUR_PACKAGES`):** Used as an explicit baseline fallback when Firestore `packages` is empty or unreachable.
- **`src/data/destinations.js` (`DESTINATIONS`):** Used as an explicit baseline fallback when Firestore `destinations` is empty or unreachable, and for curated sightseeing stop metadata.
- **`src/pages/PackageDetail.jsx`:** Still displays static `reviewsCount` / sample traveler review cards and stores `zenera_wishlist` in `localStorage` (not backed by a Firestore reviews/wishlist collection).
- **`src/pages/TourPackages.jsx`:** The "Coming Soon" early-access email input only sets local React component state (`subscribed`).

---

## 4. Frontend Changes Implemented

1. **Explicit Error & Fallback Tracking in Fleet Service ([fleet.service.ts](file:///d:/ZENERA(FINAL)/PROJECT-main/src/services/fleet.service.ts)):**
   - Updated `fetchFleetPricing()` and `useFleetPricing()` to track `lastFleetFetchError` and `isUsingFallback`, preserve `inMemoryFleetCache` on refresh failures, and expose `{ fleets, loading, error, isUsingFallback, refresh }` instead of silently swallowing errors.
2. **Created Firestore-Backed Package Service ([package.service.js](file:///d:/ZENERA(FINAL)/PROJECT-main/src/services/package.service.js)):**
   - Added `fetchPackages()`, `savePackageToFirestore()`, and `usePackages()` reading from Firestore `packages` with cache invalidation on admin save and explicit fallback to `TOUR_PACKAGES`.
   - Wired [PackagesTab.jsx](file:///d:/ZENERA(FINAL)/PROJECT-main/src/admin/tabs/PackagesTab.jsx), [HomePackagesShowcase.jsx](file:///d:/ZENERA(FINAL)/PROJECT-main/src/components/home/HomePackagesShowcase.jsx), and [TourPackages.jsx](file:///d:/ZENERA(FINAL)/PROJECT-main/src/components/packages/TourPackages.jsx) to `usePackages()` so admin package updates synchronize to customer pages.
3. **Created Firestore-Backed Destination Service ([destination.service.js](file:///d:/ZENERA(FINAL)/PROJECT-main/src/services/destination.service.js)):**
   - Added `fetchDestinations()` and `useDestinations()` reading from Firestore `destinations` with explicit fallback to `DESTINATIONS`.
   - Wired [Destinations.jsx](file:///d:/ZENERA(FINAL)/PROJECT-main/src/pages/Destinations.jsx) to `useDestinations()`.
4. **Surfaced Firestore Listener Errors in Admin Dashboard ([AdminDashboard.jsx](file:///d:/ZENERA(FINAL)/PROJECT-main/src/admin/AdminDashboard.jsx)):**
   - Added `firestoreError` state and a visible error banner with a **Retry** button when live `bookings` synchronization fails.

---

## 5. Verification & Features Blocked by Existing Backend Permissions

- **Production Build:** `vite build` executed after all changes and passed with exit code `0`.
- **Features Blocked by Existing Production Backend Permissions (Per Live Verification):**
  - Unauthenticated reads of `pricing_rules`, `destinations`, `fleets`, and `packages` on live `zenera-trips` currently return `permission-denied`, and unauthenticated `getFleetPricing` returns `403 Forbidden`. As a result, guest visitors automatically receive the explicit baseline fallback data until backend Firestore rules / IAM permissions are updated by the project owner.
  - Admin writes to `packages` require the deployed production `firestore.rules` to include a `match /packages/{packageId}` rule (currently not in production until deployed).

---

## 6. Remaining Issues

1. **Deploy `firestore.rules` for `packages`, `users` profile fields, `notifications` read updates, and public `pricing_rules`/`destinations` reads** (outside frontend-only scope).
2. **`PackageDetail.jsx` static reviews & `localStorage` wishlist:** No Firestore `reviews` or `wishlist` collection exists in the current backend schema.
3. **`TourPackages.jsx` Coming Soon notify form:** No Firestore `newsletter` / `waitlist` collection exists in the current backend schema.
