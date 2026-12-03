import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import BookPage from "./src/pages/Book.jsx";
import BookingsPage from "./src/pages/Bookings.jsx";
import CheckoutPage from "./src/pages/Checkout.jsx";
import TripEntryPage from "./src/pages/TripEntryPage.jsx";
import LandingTransitionWrapper from "./src/pages/LandingTransitionWrapper.jsx";
import HomePage from "./src/pages/HomePage.jsx";
import NotFoundPage from "./src/pages/NotFound.jsx";
import ErrorPage from "./src/pages/ErrorPage.jsx";
import OfflinePage from "./src/pages/Offline.jsx";
import ErrorBoundary from "./src/components/ErrorBoundary.jsx";
import Login from "./src/pages/Login.jsx";
import FirebaseTestPage from "./src/pages/FirebaseTestPage.jsx";
import ProtectedRoute from "./src/components/ProtectedRoute.jsx";
import FirebaseDevStatus from "./src/components/FirebaseDevStatus.jsx";
import OfflineBanner from "./src/components/pwa/OfflineBanner.jsx";
import InstallPrompt from "./src/components/pwa/InstallPrompt.jsx";
import AppDownloadPrompt from "./src/components/common/AppDownloadPrompt.jsx";
import ScrollToTop from "./src/components/common/ScrollToTop.jsx";
import { useGlobalScrollReveal } from "./src/hooks/useScrollReveal";
import { AuthProvider } from "./src/context/AuthContext";
import { ThemeProvider } from "./src/context/ThemeContext";
import { ZenAIProvider } from "./src/context/ZenAIContext";
import ZenAIChatWidget from "./src/components/chat/ZenAIChatWidget";

// Route-level code splitting for secondary pages (Phase 5 Performance)
const BookingDetailPage = lazy(() => import("./src/pages/BookingDetail.jsx"));
const DestinationsPage = lazy(() => import("./src/pages/Destinations.jsx"));
const DestinationDetailPage = lazy(() => import("./src/pages/DestinationDetail.jsx"));
const ProfilePage = lazy(() => import("./src/pages/Profile.jsx"));
const NotificationsPage = lazy(() => import("./src/pages/Notifications.jsx"));
const BookingConfirmationPage = lazy(() => import("./src/pages/BookingConfirmation.jsx"));
const CancellationRefundPage = lazy(() => import("./src/pages/CancellationRefund.jsx"));
const TourPackages = lazy(() => import("./src/pages/TourPackages.jsx"));
const PackageDetail = lazy(() => import("./src/pages/PackageDetail.jsx"));
const AboutUsPage = lazy(() => import("./src/pages/AboutUs.jsx"));
const ContactUsPage = lazy(() => import("./src/pages/ContactUs.jsx"));
const PolicyPage = lazy(() => import("./src/pages/PolicyPage.jsx"));
const AdminCancellationsPage = lazy(() => import("./src/pages/AdminCancellations.jsx"));
const AdminDashboard = lazy(() => import("./src/admin/AdminDashboard.jsx"));
const AdminAuthGuard = lazy(() => import("./src/admin/AdminAuthGuard.jsx"));

const PageRouteLoader = () => (
  <div className="min-h-[50vh] flex items-center justify-center bg-transparent">
    <div className="w-8 h-8 rounded-full border-2 border-orange/20 border-t-orange animate-spin" />
  </div>
);

export default function App() {
  useGlobalScrollReveal();

  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>
          <ZenAIProvider>
            <ScrollToTop />
            <ErrorBoundary>
              <AppDownloadPrompt />
              <Suspense fallback={<PageRouteLoader />}>
                <Routes>
          <Route path="/" element={<LandingTransitionWrapper />} />
          <Route path="/home" element={<HomePage />} />
          <Route path="/about" element={<AboutUsPage />} />
          <Route path="/about-us" element={<AboutUsPage />} />
          <Route path="/contact" element={<ContactUsPage />} />
          <Route path="/contact-us" element={<ContactUsPage />} />
          <Route path="/trip-entry" element={<TripEntryPage />} />
          <Route path="/entry" element={<TripEntryPage />} />
          <Route path="/destinations" element={<DestinationsPage />} />
          <Route path="/destinations/:destinationId" element={<DestinationDetailPage />} />
          <Route path="/destination/:destinationId" element={<DestinationDetailPage />} />
          <Route path="/packages" element={<TourPackages />} />
          <Route path="/packages/:packageId" element={<Navigate to="/packages" replace />} />
          <Route path="/tour-packages" element={<TourPackages />} />
          <Route path="/tour-packages/:packageId" element={<Navigate to="/packages" replace />} />
          <Route path="/package/:packageId" element={<Navigate to="/packages" replace />} />
          <Route path="/login" element={<Login />} />
          {/* Internal diagnostic page strictly restricted to development environments (Finding #9) */}
          {import.meta.env.DEV && (
            <Route path="/firebase-test" element={<FirebaseTestPage />} />
          )}
          <Route path="/dashboard" element={<Navigate to="/bookings" replace />} />
          <Route path="/fleets" element={<BookPage />} />
          <Route path="/fleet" element={<BookPage />} />
          <Route path="/book" element={<BookPage />} />
          <Route path="/book-trip" element={<BookPage />} />
          <Route
            path="/bookings"
            element={
              <ProtectedRoute>
                <BookingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bookings/:bookingId"
            element={
              <ProtectedRoute>
                <BookingDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/booking/:bookingId"
            element={
              <ProtectedRoute>
                <BookingDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <NotificationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/checkout"
            element={
              <ProtectedRoute>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/checkout/:bookingId"
            element={
              <ProtectedRoute>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/payment"
            element={
              <ProtectedRoute>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/payment/:bookingId"
            element={
              <ProtectedRoute>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pay/:bookingId"
            element={
              <ProtectedRoute>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/confirmation"
            element={
              <ProtectedRoute>
                <BookingConfirmationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/confirmation/:bookingId"
            element={
              <ProtectedRoute>
                <BookingConfirmationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/booking/confirmation/:bookingId"
            element={
              <ProtectedRoute>
                <BookingConfirmationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bookings/:bookingId/confirmation"
            element={
              <ProtectedRoute>
                <BookingConfirmationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bookings/:bookingId/cancel"
            element={
              <ProtectedRoute>
                <CancellationRefundPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/bookings/:bookingId/refund"
            element={
              <ProtectedRoute>
                <CancellationRefundPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cancellation"
            element={
              <ProtectedRoute>
                <CancellationRefundPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cancellation/:bookingId"
            element={
              <ProtectedRoute>
                <CancellationRefundPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/refund/:bookingId"
            element={
              <ProtectedRoute>
                <CancellationRefundPage />
              </ProtectedRoute>
            }
          />
          <Route path="/terms" element={<PolicyPage tab="terms" />} />
          <Route path="/terms-conditions" element={<PolicyPage tab="terms" />} />
          <Route path="/privacy" element={<PolicyPage tab="privacy" />} />
          <Route path="/privacy-policy" element={<PolicyPage tab="privacy" />} />
          <Route path="/cancellation-policy" element={<PolicyPage tab="cancellation" />} />
          <Route path="/refund-policy" element={<PolicyPage tab="cancellation" />} />
          <Route
            path="/admin/cancellations"
            element={
              <AdminAuthGuard>
                <AdminCancellationsPage />
              </AdminAuthGuard>
            }
          />
          <Route
            path="/admin"
            element={
              <AdminAuthGuard>
                <AdminDashboard />
              </AdminAuthGuard>
            }
          />
          <Route
            path="/zenera-control-7x9p/*"
            element={
              <AdminAuthGuard>
                <AdminDashboard />
              </AdminAuthGuard>
            }
          />
          <Route
            path="/zenera-control-7x9p"
            element={
              <AdminAuthGuard>
                <AdminDashboard />
              </AdminAuthGuard>
            }
          />
          <Route path="/offline" element={<OfflinePage />} />
          <Route path="/error" element={<ErrorPage />} />
          <Route path="/500" element={<ErrorPage />} />
          <Route path="/404" element={<NotFoundPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
              <ZenAIChatWidget />
            </ErrorBoundary>
          </ZenAIProvider>
        </Router>
      </AuthProvider>
    </ThemeProvider>
  );
}
