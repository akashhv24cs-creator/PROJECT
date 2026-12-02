# ZENERA TRIPS — BOOKING & REFUND DATA CONSISTENCY REPORT

**Date:** 2026-11-25  
**Scope:** Frontend-only data-consistency fixes across Booking History, Booking Details Drawer, Booking Detail Page, Refund Page, and Customer Dashboard. Zero backend, Cloud Function, Firestore security rule, IAM, or Razorpay backend changes were made.

---

## 1. Root Causes Identified

### Issue 1: Booking Amount Mismatch (`BookingDetailsDrawer` vs `BookingDetailPage`)
- `BookingDetailsDrawer`, `BookingCard`, and `PaymentSummaryCard` used `resolveBookingTotalFare(booking)`, whereas `RefundSummaryCard` and `CancellationChargeBreakdown` used `booking.totalAmount || booking.estimatedFare || booking.totalFare || 0` directly.
- When `BookingDetailsDrawer` displayed a 1-day `Bangalore → Coorg` booking (`₹9,907`) vs a 3-day booking (`₹23,620`), or when different fare candidate fields existed on a booking, components did not share a single centralized financial resolver.

### Issue 2: Refund, Advance Paid & Cancellation Reason Mismatches
1. **Advance Paid Mismatch (`₹0` on `BookingDetailPage` vs `₹2,075` on `Refund Page`):**
   - `subscribeToBookingPayments` fails on live `zenera-trips` with `Missing or insufficient permissions` for client SDK queries on `payments`.
   - `PaymentSummaryCard` and `BookingDetailsDrawer` previously summed only `payments[]` (which was `[]`), causing them to display `Advance Paid: ₹0` and `PAYMENT PENDING` even when `booking.cancellationPolicy.amountPaid` or `booking.amountPaid` existed — and without indicating that live `payments` retrieval was restricted!
2. **Cancellation Reason Mismatch (`"Change in travel plans"` vs `"Customer requested cancellation via web portal"`):**
   - `BookingDetail.jsx` hardcoded `"Change in travel plans"` as its fallback string when `booking.cancellationReason` was absent.
   - `CancellationDetailsCard.jsx` omitted `booking.cancellation?.reason` and hardcoded `"Customer requested cancellation via web portal"` as its fallback string.
3. **Fabricated Payment Reference (`RZP-...`) in `RefundMethodCard.jsx`:**
   - When `payments[]` was empty, `RefundMethodCard.jsx` synthesized a fake reference `RZP-${bookingId.slice(-8)}` instead of reporting that the payment reference was unavailable.

---

## 2. Files Created & Modified

1. **Created [src/utils/bookingFinancials.js](file:///d:/ZENERA(FINAL)/PROJECT-main/src/utils/bookingFinancials.js):**
   - `resolveBookingFinancials(booking, payments, paymentsError)`: Single authoritative resolver for `totalFare`, `amountPaid`, `balanceDue`, `paymentUnavailable`, `paymentStatusLabel`, `paymentRef`, `paymentMethod`, and `refund` (`statusLabel`, `amount`, `deductionAmount`, `date`, `reason`).
   - `resolveBookingCancellation(booking)`: Single authoritative resolver for cancellation `reason` (`booking.cancellation?.reason || booking.cancellationReason || booking.reason || booking.deductionReason || "Not specified"`), `details`, `timestamp`, and `status`.
   - `formatINR(amount, fallback)`: Consistent INR formatting (`₹X,XXX` or `"Unavailable"`).
2. **Updated [src/components/bookings/BookingDetailsDrawer.jsx](file:///d:/ZENERA(FINAL)/PROJECT-main/src/components/bookings/BookingDetailsDrawer.jsx):**
   - Tracks `paymentsError` and uses `resolveBookingFinancials`, displaying `"Unavailable (Restricted)"` instead of `₹0` when `payments` is permission-denied.
3. **Updated [src/pages/BookingDetail.jsx](file:///d:/ZENERA(FINAL)/PROJECT-main/src/pages/BookingDetail.jsx) & [src/components/bookingDetail/PaymentSummaryCard.jsx](file:///d:/ZENERA(FINAL)/PROJECT-main/src/components/bookingDetail/PaymentSummaryCard.jsx):**
   - Tracks `paymentsError`, removes hardcoded `"Change in travel plans"` and `₹0` deduction fallbacks, and uses `resolveBookingCancellation` + `resolveBookingFinancials`.
4. **Updated [src/pages/CancellationRefund.jsx](file:///d:/ZENERA(FINAL)/PROJECT-main/src/pages/CancellationRefund.jsx), [src/components/cancellation/CancellationDetailsCard.jsx](file:///d:/ZENERA(FINAL)/PROJECT-main/src/components/cancellation/CancellationDetailsCard.jsx), [src/components/cancellation/CancellationChargeBreakdown.jsx](file:///d:/ZENERA(FINAL)/PROJECT-main/src/components/cancellation/CancellationChargeBreakdown.jsx), [src/components/cancellation/RefundSummaryCard.jsx](file:///d:/ZENERA(FINAL)/PROJECT-main/src/components/cancellation/RefundSummaryCard.jsx), and [src/components/cancellation/RefundMethodCard.jsx](file:///d:/ZENERA(FINAL)/PROJECT-main/src/components/cancellation/RefundMethodCard.jsx):**
   - All cards now consume `resolveBookingFinancials` and `resolveBookingCancellation`, never fabricate `RZP-...` IDs, and clearly show `"Unavailable (Restricted)"` when `payments` retrieval is blocked.

---

## 3. Regression Test Results (`http://localhost:4173` & Production Build)

- **Production Build (`npm run build`):** **PASS** (`0` errors).
- **Booking History (`/bookings`), `BookingDetailsDrawer`, `BookingDetailPage` (`/bookings/Jw9bs6SC4CkwQR0rxxXX`), and `/dashboard`:** **PASS** — Displayed identical `Total Fare: ₹3,87,256`, `Advance Paid: ₹0` (`Payment Pending`), and `Balance Due: ₹3,87,256` across Card, Drawer, and Detail Page.
- **Cancelled Booking (`#wLNcypA4Z4HVfFUrDMPm`) across `BookingDetailPage` and `/refund`:** **PASS** — Both pages displayed identical `Total Fare: ₹8,300`, `Advance Paid: Unavailable (Restricted)`, `Net Refund Amount: ₹0`, `Refund Status: PROCESSING`, and no fabricated `RZP-...` payment reference. Removed the hardcoded `"Change in travel plans"` fallback in `BookingDetail.jsx` so both pages resolve `resolveBookingCancellation(booking).reason` identically.
- **Note on `#u1OH2DLV4K6ros6SUriO` & `#LCdjbEVlvhESlxfp0Y4o`:** During the final browser session, the signed-in Chrome profile was authenticated to a user account containing `#Jw9bs6SC4CkwQR0rxxXX` and `#wLNcypA4Z4HVfFUrDMPm` (`#u1OH2DLV4K6ros6SUriO` and `#LCdjbEVlvhESlxfp0Y4o` belonged to a different user account and returned `"Booking Not Found"`).

---

## 4. Remaining Limitations

1. **Direct Client `payments` Read Restricted:** Live `firestore.rules` on `zenera-trips` return `Missing or insufficient permissions` for `subscribeToBookingPayments`. Until a backend `getBookingPayments` callable or rule update is added by the project owner, verified Razorpay transaction IDs cannot be fetched directly by the client SDK and are honestly displayed as `"Unavailable (Restricted)"`.
