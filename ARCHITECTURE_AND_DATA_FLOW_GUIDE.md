# Zenera Trips — Complete Architecture, Frontend, Backend & Data Flow Guide

This guide explains **everything** about how the **Zenera Trips** web application (`Zenera-final-review`) works—from the big-picture architecture down to what runs on every single page and what exact data is sent between the frontend and backend.

---

## 1. The Big Picture: 3-Tier Serverless Architecture

Traditional websites run a single backend server 24/7 (like Express or Django). Zenera Trips uses a **Serverless + BaaS (Backend-as-a-Service)** architecture:

```
┌───────────────────────────┐
│   1. FRONTEND (Browser)   │  React 18 + Vite + Tailwind + TypeScript
│   Runs on user's device   │
└─────────────┬─────────────┘
              │
      ┌───────┴────────────────────────┐
      ▼                                ▼
┌──────────────────────┐    ┌──────────────────────────┐
│  2. FIREBASE BaaS    │    │  3. CLOUD FUNCTIONS      │
│  - Auth (Login)      │    │  (Serverless Backend)    │
│  - Firestore (DB)    │◄──►│  Node.js 22 in           │
│  - Storage (Photos)  │    │  functions/index.js      │
│  - Hosting (CDN)     │    │  Talks to Razorpay & AI  │
└──────────────────────┘    └──────────────────────────┘
```

1. **Frontend (Client)**: Runs in the user's browser. Handles UI rendering, animations, client-side routing, form inputs, and local preview calculations.
2. **Firebase BaaS**: Provides **Authentication**, **Cloud Firestore** (NoSQL database), **Cloud Storage** (files/images), and **Firebase Hosting**, protected by `firestore.rules`.
3. **Backend (Cloud Functions)**: Node.js 22 serverless functions in `functions/index.js` that run on Google Cloud *only when called*. They handle sensitive logic the browser must **never** be trusted with (secret API keys, payment verification, authoritative fare math, refunds, and AI calls).

---

## 2. How the Frontend Works

The frontend is a **Single-Page Application (SPA)** and **Progressive Web App (PWA)** built with **React 18**, **Vite**, and **Tailwind CSS** (`package.json`).

### A. Bootstrapping (`main.jsx`)
1. The browser loads `index.html`, which executes `main.jsx`.
2. `main.jsx` registers the **PWA Service Worker** (`registerSW` from `virtual:pwa-register`) so assets are cached and `/offline` can be shown when internet drops.
3. React mounts `<App />` into `<div id="root">`.

### B. Global Context Providers (`App.jsx`)
`<App />` wraps the entire app in global React Context Providers:
- `ThemeProvider`: Manages Light Mode / Dark Mode.
- `AuthProvider` (`src/context/AuthContext.tsx`): Listens to Firebase Auth login state and loads the user's Firestore profile.
- `Router` (`BrowserRouter` from `react-router-dom`): Handles URL navigation in JavaScript without reloading the page.
- `ZenAIProvider`: Manages global state for the floating AI chatbot (`ZenAIChatWidget`).

### C. Code Splitting & Route Guards (`App.jsx`)
- Secondary pages (e.g., `BookingDetailPage`, `ProfilePage`, `AdminDashboard`) use `React.lazy(() => import(...))` + `<Suspense>` so Vite splits them into separate JS chunks downloaded only when visited.
- **Customer Protected Routes** (`/bookings`, `/checkout`, `/profile`, `/notifications`, `/confirmation`, `/cancellation`, etc.) are wrapped in `<ProtectedRoute>` — unauthenticated users are redirected to `/login`.
- **Admin Route** (`/zenera-control-7x9p` and `/zenera-control-7x9p/*`) is wrapped in `<AdminAuthGuard>` — requires Firebase Auth Custom Claims (`admin: true` or `role: "admin"`).

---

## 3. Authentication & Security (`firestore.rules` & `firebase.ts`)

### A. Public Config vs. Secret Keys
- `src/config/firebase.ts` contains `apiKey`, `projectId`, `appId`, etc. These are **not secrets**—they only identify which Firebase project the browser connects to.
- Secret keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, Gemini API key) live exclusively in **Firebase Secret Manager / Cloud Functions environment** and never reach the browser.

### B. Database Security Rules (`firestore.rules`)
Because the browser talks directly to Firestore, `firestore.rules` acts as the security bouncer:
- **Users (`/users/{userId}`)**: Users can only read/update their own profile, and are blocked from modifying `isAdmin`, `isDriver`, `role`, `uid`, or `createdAt`.
- **Admin Verification (`isAdmin()`)**: Checks `request.auth.token` **Custom Claims**, not a normal Firestore field.
- **Bookings (`/bookings/{bookingId}`)**: `allow create: if isAdmin();` — Regular users **cannot** create a booking directly from the browser (preventing price tampering). Bookings must be created via the `createBooking` Cloud Function.

---

## 4. How API Calls Happen (3 Patterns)

UI components use a **Service Layer** (`src/services/*.ts` / `.js`) instead of raw `fetch()` calls:

1. **Callable Cloud Functions (`httpsCallable`)** — *Main API Pattern*:
   - Frontend calls `httpsCallable(functions, "functionName")(payload)`.
   - Firebase SDK automatically attaches the user's Auth JWT in the `Authorization` header and sends an HTTPS `POST` to `us-central1-zenera-trips.cloudfunctions.net`.
   - Backend (`onCall` in `functions/index.js`) automatically verifies the JWT and provides `request.auth.uid`.
2. **Direct Firestore Queries & Real-Time Listeners (`getDocs`, `onSnapshot`)**:
   - Used to read permitted data and stream live updates (e.g., booking status or driver assignment updates) without polling.
3. **HTTP Webhooks (`onRequest`)**:
   - `razorpayWebhook` in `functions/index.js` is a public HTTP endpoint called directly by **Razorpay's servers** for asynchronous payment/refund updates.

---

## 5. Page-by-Page Breakdown: Frontend vs. Backend

### Global (Every Page)
- **ZENAI Chatbot (`ZenAIChatWidget`)**:
  - **Frontend**: Floating chat button, message UI, conversation UUID (`ZenAIContext`), and offline rule-based fallback (`src/services/zenaiIntelligence.ts`).
  - **Backend**: `src/services/chat.service.ts` calls `webchatwithzenera` Cloud Function, which queries Google Gemini securely on the server.

### Public & Marketing Pages
| Page & Route(s) | Frontend (Browser) | Backend (Server / DB) |
| :--- | :--- | :--- |
| **Landing & Home** (`/`, `/home`) | 100% Frontend: intro car transition, Hero, Fleet, Routes, Why Zenera, Testimonials, App CTA, Footer (Framer Motion & Three.js). | None (beyond global Auth check & ZENAI). |
| **About Us** (`/about`, `/about-us`) | 100% Frontend: static company info & animations. | None. |
| **Policies** (`/terms`, `/privacy`, `/cancellation-policy`, `/refund-policy`) | 100% Frontend: renders `PolicyPage` tabs. | None. |
| **Contact Us** (`/contact`, `/contact-us`) | Form validation & UI in `ContactFormCard.jsx`. | `contact.service.ts` saves enquiry to Firestore. |
| **Trip Entry** (`/trip-entry`, `/entry`) | Trip search UI, autocomplete, passes params to `/book`. | `places.service.js`, `route.service.ts`, `fleet.service.ts` (`useFleetPricing` / `getFleetPricing`). |
| **Destinations & Detail** (`/destinations`, `/destinations/:destinationId`) | Filters, cards, itinerary tabs, route preview UI. | `destination.service.js` fetches destination data (Firestore + local fallback). |
| **Tour Packages** (`/packages`, `/tour-packages`) | Package cards, category filters, UI layout. | Static/local package catalog & service helpers. |

### Authentication
| Page & Route(s) | Frontend (Browser) | Backend (Server / DB) |
| :--- | :--- | :--- |
| **Login** (`/login`) | Phone formatting, OTP input, Google Sign-In button, reCAPTCHA widget. | Firebase Auth verifies OTP / Google OAuth & issues JWT; `AuthContext` creates/reads `/users/{uid}` in Firestore. |

### Booking, Payment & Post-Booking (Protected by `<ProtectedRoute>`)
| Page & Route(s) | Frontend (Browser) | Backend (Server / DB) |
| :--- | :--- | :--- |
| **Book a Trip / Fleet** (`/book`, `/book-trip`, `/fleets`, `/fleet`) | Date/time pickers, vehicle cards, instant fare preview, route validation. | `estimateTripCost` Cloud Function (server fare math) & `createBooking` Cloud Function (writes booking to Firestore). |
| **Checkout & Payment** (`/checkout`, `/checkout/:bookingId`, `/payment/:bookingId`, `/pay/:bookingId`) | Fare breakdown, 25%/50%/100% advance selector, loads Razorpay `checkout.js` modal. | `createRazorpayOrder` (creates Razorpay order after price cross-check), `verifyRazorpayPayment` (HMAC-SHA256 + Razorpay API check), `razorpayWebhook` (backup). |
| **Booking Confirmation** (`/confirmation`, `/confirmation/:bookingId`, etc.) | Ticket/receipt UI and navigation buttons. | Real-time `onSnapshot` on booking & payment docs in Firestore. |
| **My Bookings** (`/bookings`) | Tabs (Upcoming / Completed / Cancelled), filters, cards. | Real-time `onSnapshot` on user's Firestore bookings (and/or `getBookingsByUser`). |
| **Booking Detail** (`/bookings/:bookingId`, `/booking/:bookingId`) | Driver info, vehicle number, fare breakdown, action buttons. | Real-time `onSnapshot` on single booking + its payment docs in Firestore. |
| **Cancellation & Refund** (`/bookings/:bookingId/cancel`, `/cancellation/:bookingId`, `/refund/:bookingId`, etc.) | 5-tier refund preview, reason form, refund status UI. | `requestBookingCancellation` / `webcancelbooking` Cloud Functions calculate refund tier, update Firestore, and trigger refund. |

### User Account Pages (Protected by `<ProtectedRoute>`)
| Page & Route(s) | Frontend (Browser) | Backend (Server / DB) |
| :--- | :--- | :--- |
| **Profile** (`/profile`) | Profile form inputs & avatar file picker. | Firestore updates `/users/{uid}`; Firebase Cloud Storage stores uploaded avatar (`storage.service.ts`). |
| **Notifications** (`/notifications`) | Notification list, unread badges, mark-as-read UI. | `notification.service.ts` subscribes to & updates Firestore notifications. |

### Admin Control Panel (Protected by `<AdminAuthGuard>`)
| Page & Route(s) | Frontend (Browser) | Backend (Server / DB) |
| :--- | :--- | :--- |
| **Admin Dashboard** (`/zenera-control-7x9p`, `/zenera-control-7x9p/*`) | `AdminAuthGuard` checks admin custom claims; `adminData.service.js` normalizes records & computes analytics across all tabs (`Home`, `Bookings`, `Calendar`, `Fleet`, `Packages`, `Payments`, `Cancellations`, `Customers`, `Enquiries`, `Analytics`, `Settings`). | Live Firestore `onSnapshot` streams for `users`, `bookings`, `payments`, `reviews`, and `enquiries`. Calls `approveBookingCancellation` / `rejectBookingCancellation` Cloud Functions; writes direct sales/fleet/package updates to Firestore & Storage. |

### System & Dev Pages
- **Offline / Error / 404** (`/offline`, `/error`, `/500`, `/404`): 100% Frontend fallback pages.
- **Firebase Test** (`/firebase-test`, `DEV` mode only): Browser diagnostic page that pings Firebase App, Auth, Firestore, Storage, and Cloud Functions.

---

## 6. Exact Data Payloads Sent Frontend → Backend

### 1. Trip Estimate (`estimateTripCost`)
Sent from `src/services/booking.service.ts`:
```json
{
  "vehicleType": "suv",
  "vehicleId": "...",
  "destinations": ["Coorg"],
  "stops": ["Mysore"],
  "tripType": "round-trip",
  "distanceKm": 520,
  "startDate": "2026-12-10T06:00:00.000Z",
  "endDate": "2026-12-12T20:00:00.000Z",
  "advancePercent": 25
}
```
- **Returns**: Server-calculated `baseFare`, `driverAllowance`, `tripDays`, `minKmPerDay`, GST breakdown, and `totalEstimate`.

### 2. Create Booking (`createBooking`)
Sent from `src/services/booking.service.ts`:
- Route & leg details (`routeLegs`, `routeDistanceKm`, `tripDays`), vehicle details (`vehicleId`, `vehicleType`, `vehicleName`), dates, fare fields, and `idempotencyKey` (prevents duplicate bookings on double-click).
- **Returns**: `{ bookingId, status: "pending", createdAt }`.

### 3. Create Razorpay Order (`createRazorpayOrder`)
Sent from `src/services/booking.service.ts`:
```json
{
  "bookingId": "ZNR-...",
  "amount": 4500,
  "currency": "INR"
}
```
- **Backend checks**: Ownership (`request.auth.uid`), booking status, and cross-checks `amount` against `advanceAmount` / `totalAmount` / `balanceDue` in Firestore.
- **Returns**: `{ status: "success", orderId, keyId, amountInPaise }`.

### 4. Verify Razorpay Payment (`verifyRazorpayPayment`)
Sent from `src/services/booking.service.ts` after Razorpay Checkout completes:
```json
{
  "bookingId": "ZNR-...",
  "razorpayPaymentId": "pay_...",
  "razorpayOrderId": "order_...",
  "razorpaySignature": "hex_signature...",
  "amount": 4500,
  "totalFare": 18000,
  "balanceDue": 13500
}
```
- **Backend checks**: Verifies `HMAC-SHA256(orderId + "|" + paymentId, RAZORPAY_KEY_SECRET)` using `crypto.timingSafeEqual` and queries `https://api.razorpay.com/v1/payments/{id}` to confirm `captured`/`authorized` status, then updates Firestore.

### 5. Request Cancellation (`requestBookingCancellation`)
Sent from `src/services/booking.service.ts`:
```json
{
  "bookingId": "ZNR-...",
  "userId": "uid_...",
  "reason": "...",
  "additionalDetails": "...",
  "platform": "web"
}
```
- **Backend does**: Computes the 5-tier cancellation deduction based on hours before trip start and updates Firestore to `cancellation_requested`.

### 6. ZENAI Chat (`webchatwithzenera`)
Sent from `src/services/chat.service.ts`:
```json
{
  "message": "Suggest a 2-day Coorg trip for 6 people",
  "conversationId": "uuid-...",
  "uid": "user_uid_or_anonymous",
  "history": []
}
```
- **Returns**: `{ reply, conversationId }`.

---

## 7. Build & Hosting (`firebase.json`)

Running `npm run build` (`vite build`) bundles React, TypeScript, and Tailwind CSS into static assets in `dist/`. **Firebase Hosting** serves `dist/` globally with:
- **SPA Rewrite (`**` → `/index.html`)**: Lets React Router handle direct page refreshes on routes like `/bookings/123`.
- **Security Headers**: Strict `Content-Security-Policy`, `HSTS`, `X-Content-Type-Options`, and `X-Frame-Options`.
