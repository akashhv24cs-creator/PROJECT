# 🚗 Zenera Trips — Outstation Group Travel Platform

> **"Chalo Kahi Bhi."** — Bangalore's leading outstation group vehicle rental and curated road trip platform. Book Sedans, SUVs, Luxury Innova Crysta, and 12–16 Seater Tempo Travellers with verified chauffeurs, instant pricing, live tracking, and secure digital payments.

---

## 📑 Table of Contents
- [Tech Stack Overview](#-tech-stack-overview)
- [Key Features](#-key-features)
- [Project Architecture](#-project-architecture)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Backend Cloud Functions](#-backend-cloud-functions)
- [Security & Rules](#-security--rules)
- [Deployment](#-deployment)
- [Scripts & Utilities](#-scripts--utilities)

---

## 🛠 Complete Tech Stack

### 1. Frontend & Client Core
| Technology | Version | Purpose |
|---|---|---|
| **React** | `^18.3.0` | UI library utilizing Concurrent Features, Context API, and modern custom hooks |
| **Vite** | `^5.4.10` | Next-generation ESM-based build tool and lightning-fast dev server |
| **TypeScript** | `^7.0.2` | Strong static typing for services, contexts, and domain models |
| **React Router DOM** | `^7.18.2` | Declarative client-side routing, protected auth routes, dynamic URL parameters |

### 2. Styling, UI & Motion
| Technology | Version | Purpose |
|---|---|---|
| **Tailwind CSS** | `^3.4.14` | Utility-first CSS framework with tailored brand color tokens and dark mode |
| **PostCSS & Autoprefixer** | `^8.4.47` / `^10.4.20` | CSS processing, linting, and vendor prefix automation |
| **Framer Motion** | `^11.0.0` | Production spring physics, scroll-triggered reveals, and micro-animations |
| **Three.js** | `^0.185.1` | WebGL 3D rendering for interactive earth/globe and road scenes |
| **Lucide / SVG Icons** | Custom | Vector iconography optimized for travel, amenities, and fleet specs |

### 3. Backend & Cloud Infrastructure (Serverless BaaS)
| Technology | Version | Purpose |
|---|---|---|
| **Google Cloud Functions (Gen 2 & Gen 1)** | `^7.4.0` | Serverless backend APIs running on **Node.js 22** runtime |
| **Firebase Admin SDK** | `^14.3.0` | Server-side privileged access for orders, refunds, and user management |
| **Cloud Firestore** | Firebase 10 | Real-time NoSQL cloud database for users, bookings, fleets, routes & chats |
| **Firebase Authentication** | Firebase 10 | Phone OTP authentication (with reCAPTCHA), Email/Password, and Google OAuth |
| **Firebase Cloud Storage** | Firebase 10 | Object storage for profile avatars, vehicle photos, and ride documentation |
| **Firebase Hosting** | Firebase 10 | Fast global CDN hosting with strict CSP and security headers |

### 4. Payments & Financial Transactions
| Technology | Details | Purpose |
|---|---|---|
| **Razorpay Payment Gateway** | Web Checkout SDK v1 | Standardized checkout for credit/debit cards, UPI, netbanking & wallets |
| **Payment Backend Engine** | HMAC-SHA256 Verification | Server-side order creation (`createRazorpayOrder`) and tamper-proof verification |
| **Flexible Advance Options** | 25%, 50%, or 100% | Pay advance deposit online to confirm ride; balance payable to driver |
| **Refund Engine** | Automated 5-Tier Policy | Tier-based cancellation refunds processed directly back to source |

### 5. Artificial Intelligence (ZENAI Concierge)
| Technology | Details | Purpose |
|---|---|---|
| **Google Gemini API** | `gemini-1.5-flash`, `gemini-2.0-flash`, `gemini-1.5-pro` | Generative AI assistant providing real-time custom itineraries and vehicle advice |
| **Fallback Knowledge Engine** | Built-in Expert Rule Base | Instant fallback responses for South Indian road trip queries |

### 6. Progressive Web App (PWA) & Offline Support
| Technology | Details | Purpose |
|---|---|---|
| **vite-plugin-pwa** | `^1.3.0` | Workbox service worker caching, install prompt, and manifest automation |
| **Workbox Caching** | CacheFirst & StaleWhileRevalidate | Google Fonts and static assets cached; sensitive auth/payment endpoints bypassed |
| **Offline Screen** | `Offline.jsx` | Graceful fallback when the user loses network connectivity |

### 7. Performance & Optimization
| Technology | Details | Purpose |
|---|---|---|
| **Sharp** | `^0.35.3` | High-speed Node image pipeline for WebP conversion and responsive assets |
| **Code Splitting** | Vite manual chunks | Dynamic chunking for Three.js, Firebase SDKs, and page components |

---

## 🚀 Key Features

- **Dynamic Trip Builder (`/book`)**: One-way, round-trip, and multi-day outstation bookings with real-time distance and fare estimation.
- **Fleet Showcase (`/fleets`)**: Prime Sedans (Dzire/Etios), Prime SUVs (Ertiga/Rumion), Luxury SUVs (Innova Crysta), and Tempo Travellers (12–16 seaters).
- **Curated Destinations & Tour Packages (`/destinations`, `/packages`)**: Pre-planned itineraries for Coorg, Ooty, Wayanad, Chikmagalur, Mysore, Goa, and more.
- **Secure Razorpay Checkout (`/checkout`)**: Dynamic checkout flow with order creation, signature verification, and instant confirmation.
- **Customer Dashboard & Live Tracking (`/bookings`, `/booking/:id`)**: View active and historical trips, assigned chauffeur details, vehicle number, and live trip status.
- **Tiered Cancellation & Refund Engine (`/cancel-booking/:id`)**:
  - `> 72 hours prior`: 100% full refund (₹0 deduction)
  - `48 – 72 hours`: ₹200 flat deduction
  - `24 – 48 hours`: 12.5% fare deduction
  - `12 – 24 hours`: 18.75% fare deduction
  - `< 12 hours`: 25% fare deduction
- **ZENAI Travel Concierge**: Floating AI chatbot assistant with contextual itinerary generator and fleet recommendations.
- **Theme Support**: Seamless Dark Mode (`#07111F`) and Light Mode (`#FFFBF7`) toggle with anti-FOUC initialization.

---

## 📂 Project Architecture

```
PROJECT-main/
├── dist/                          # Production build output
├── functions/                     # Firebase Cloud Functions (Node 22)
│   ├── .env                       # Backend secrets (Razorpay, Gemini API)
│   ├── index.js                   # Cloud Functions API entry point (3000+ lines)
│   ├── package.json               # Backend dependencies (firebase-admin, functions)
│   └── test_*.js                  # Cloud function verification tests
├── public/                        # Static assets, PWA icons, manifest
├── scripts/                       # Asset processing & verification scripts
│   ├── set-gemini-key.cjs         # CLI tool to store Gemini API key
│   ├── verify_payment_system.js   # Automated Razorpay integration tests
│   └── process_*.cjs              # Image optimization and asset compression
├── src/
│   ├── components/                # Modular UI components
│   │   ├── booking/               # Trip selector, date picker, fare calculator
│   │   ├── chat/                  # ZENAI Chat UI & avatar animations
│   │   ├── checkout/              # Razorpay checkout modal & payment options
│   │   ├── common/                # Buttons, modals, badges, inputs
│   │   ├── dashboard/             # User stats and active ride cards
│   │   └── home/                  # Hero, Fleet, Routes, Testimonials
│   ├── config/
│   │   ├── firebase.ts            # Firebase client initialization
│   │   └── appDownload.js         # App store links and config
│   ├── context/
│   │   ├── AuthContext.tsx        # Authentication state & session manager
│   │   ├── ThemeContext.tsx       # Dark / Light theme toggle provider
│   │   └── ZenAIContext.tsx       # AI chat state & conversation streaming
│   ├── data/                      # Fleets, routes, packages, destinations data
│   ├── hooks/                     # Custom React hooks (useAuth, useTheme, etc.)
│   ├── pages/                     # Routed view components (18 pages)
│   ├── services/                  # Business logic & Firebase services
│   │   ├── auth.service.ts        # OTP, login, signout, user profile
│   │   ├── booking.service.ts     # Booking creation, status updates, cancel
│   │   ├── chat.service.ts        # Gemini AI & Cloud Function chat calls
│   │   ├── fleet.service.ts       # Fleet pricing & availability
│   │   ├── payment.service.ts     # Razorpay SDK loader & verification
│   │   └── route.service.ts       # Route calculations & stops
│   ├── types/                     # TypeScript declarations
│   ├── utils/                     # Formatting, date helpers, calculations
│   ├── App.jsx                    # Root component
│   ├── Routes.jsx                 # Router definitions
│   ├── index.css                  # Tailwind styles and custom utilities
│   └── main.jsx                   # React DOM entry point
├── firebase.json                  # Firebase Hosting, Functions, and Firestore config
├── firestore.rules                # Production security rules for Firestore
├── storage.rules                  # Security rules for Firebase Storage
├── tailwind.config.js             # Tailwind design tokens & breakpoints
├── vercel.json                    # Vercel deployment configuration
├── vite.config.js                 # Vite plugins, PWA, and dev API proxy
└── package.json                   # Root dependencies & scripts
```

---

## ⚡ Getting Started

### Prerequisites
- **Node.js**: `v20.x` or `v22.x` (Recommended: Node 22)
- **npm**: `v9+` or `v10+`
- **Firebase CLI** (optional, for functions & hosting): `npm install -g firebase-tools`

### 1. Installation
Clone the repository and install dependencies in both root and functions:

```bash
# Install frontend dependencies
npm install

# Install Cloud Functions dependencies
cd functions
npm install
cd ..
```

### 2. Local Development Server
Start the Vite development server with the integrated Razorpay dev proxy:

```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### 3. Production Build
Compile and bundle the frontend for production:

```bash
npm run build
```
Preview the built application locally:
```bash
npm run preview
```

---

## 🔑 Environment Variables

### Frontend (`.env` in project root)
Create a `.env` file in the project root:

```env
# Firebase Client SDK Configuration
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_FIREBASE_MEASUREMENT_ID=your_measurement_id

# Razorpay Client Key ID
VITE_RAZORPAY_KEY_ID=rzp_test_your_key_id

# Optional Client Gemini Key (or configured via Firestore system_config)
VITE_GEMINI_API_KEY=your_gemini_api_key
```

### Backend (`functions/.env`)
Create a `functions/.env` file:

```env
# Razorpay Credentials
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret

# AI & Additional Integrations
GEMINI_API_KEY=your_gemini_api_key
```

---

## ☁ Backend Cloud Functions

Run the Firebase local emulator suite:

```bash
cd functions
npm run serve
```

Deploy functions to Firebase:
```bash
firebase deploy --only functions
```

### Available Cloud Function Endpoints:
- `createRazorpayOrder`: Validates amount and issues a Razorpay order.
- `verifyRazorpayPayment`: Validates HMAC signature and confirms booking.
- `getPaymentStatus`: Fetches real-time status of transaction.
- `createBooking`: Validates fleet availability and creates booking record.
- `cancelBooking` / `webcancelbooking`: Computes tiered deduction and processes refund.
- `estimateTripCost`: Calculates distance, tolls, state taxes, and fleet fare.
- `chatWithZenera` / `webchatwithzenera`: AI travel concierge powered by Google Gemini.

---

## 🛡 Security & Rules

- **Firestore Rules (`firestore.rules`)**: Granular authorization ensuring users only read and write their own profile and booking data, with payment updates restricted to serverless functions.
- **Storage Rules (`storage.rules`)**: Verifies uploaded mime types, ownership, and image file size limits.
- **Content Security Policy (CSP)**: Pre-configured in `firebase.json` and `vercel.json` with whitelisted origins for Razorpay Checkout, Google Fonts, and Firebase APIs.

---

## 🌐 Deployment

### Deploy to Firebase Hosting
```bash
# Build the application
npm run build

# Deploy hosting, firestore rules, and functions
firebase deploy
```

### Deploy to Vercel
Push your repository to GitHub and import it on [vercel.com](https://vercel.com):
- Framework Preset: **Vite**
- Build Command: `npm run build`
- Output Directory: `dist`
- Configure Environment Variables under Project Settings.

---

## 📄 License
This project is proprietary software belonging to **Zenera Trips**. All rights reserved.
