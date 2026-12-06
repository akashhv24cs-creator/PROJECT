import { useState, useEffect, useMemo, useCallback } from "react";
import { useAuth } from "../hooks/useAuth";
import { adminLogout } from "./adminAuth.service";
import AdminSidebar from "./components/AdminSidebar";
import AdminHeader from "./components/AdminHeader";
import BookingDetailsDrawer from "./components/BookingDetailsDrawer";
import HomeTab from "./tabs/HomeTab";
import BookingsTab from "./tabs/BookingsTab";
import CancellationsTab from "./tabs/CancellationsTab";
import CalendarTab from "./tabs/CalendarTab";
import FleetTab from "./tabs/FleetTab";
import CustomersTab from "./tabs/CustomersTab";
import PackagesTab from "./tabs/PackagesTab";
import PaymentsTab from "./tabs/PaymentsTab";
import AnalyticsTab from "./tabs/AnalyticsTab";
import SettingsTab from "./tabs/SettingsTab";
import ContactEnquiriesTab from "./tabs/ContactEnquiriesTab";
import LogSaleModal from "./modals/LogSaleModal";
import { db } from "../config/firebase";
import { collection, query, onSnapshot, getDocs } from "firebase/firestore";
import {
  normalizeAdminBooking,
  normalizeAdminPayment,
  calculateDashboardStatistics,
} from "./services/adminData.service";
import { getLocalCancellationRequests } from "../services/booking.service";

export default function AdminDashboard() {
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState("overview"); // overview, bookings, cancellations, calendar, fleet, customers, packages, payments, analytics, settings
  const [rawBookings, setRawBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [paymentsReview, setPaymentsReview] = useState([]);
  const [contactEnquiries, setContactEnquiries] = useState([]);
  const [usersMap, setUsersMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [firestoreError, setFirestoreError] = useState(null);
  const [syncTrigger, setSyncTrigger] = useState(0);
  const [lastRefreshed, setLastRefreshed] = useState(new Date());

  // Search & Navigation States
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [showLogSaleModal, setShowLogSaleModal] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  // Real-time Firestore synchronization for Bookings, Users, Payments & Reviews
  // Initializes ONLY after currentUser & admin custom claims are verified.
  useEffect(() => {
    let isMounted = true;
    let unsubscribeBookings = () => {};
    let unsubscribeUsers = () => {};
    let unsubscribePayments = () => {};
    let unsubscribeReviews = () => {};
    let unsubscribeEnquiries = () => {};

    if (!currentUser?.uid) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setFirestoreError(null);

    const collectionErrors = {};
    const syncErrorBanner = () => {
      if (!isMounted) return;
      const msgs = Object.entries(collectionErrors)
        .filter(([, msg]) => Boolean(msg))
        .map(([col, msg]) => `${col}: ${msg}`);
      setFirestoreError(msgs.length > 0 ? msgs.join(" | ") : null);
    };

    const startListeners = async () => {
      try {
        // Ensure Firebase Auth token is fresh and carries admin custom claims before subscribing
        const tokenResult = await currentUser.getIdTokenResult(syncTrigger > 0);
        const hasAdminClaim =
          tokenResult?.claims?.admin === true ||
          tokenResult?.claims?.role === "admin";

        if (!isMounted) return;

        if (!hasAdminClaim) {
          setFirestoreError(
            "Administrator custom claims ('admin': true or 'role': 'admin') are missing on this account's Firebase Auth token."
          );
          setLoading(false);
          return;
        }

        // 1. Subscribes to Users Collection for Customer Join & Directory
        unsubscribeUsers = onSnapshot(
          query(collection(db, "users")),
          (snapshot) => {
            if (!isMounted) return;
            delete collectionErrors.users;
            syncErrorBanner();
            const map = {};
            snapshot.forEach((docSnap) => {
              const u = docSnap.data();
              map[docSnap.id] = {
                uid: docSnap.id,
                name: (u.displayName || u.name || u.fullName || "").trim(),
                phone: (u.phoneNumber || u.phone || u.contact || "").trim(),
                email: (u.email || "").trim(),
              };
            });
            setUsersMap(map);
          },
          (err) => {
            console.warn("SAFE DIAGNOSTIC LOG — Firestore users listener:", err?.message);
            collectionErrors.users = err?.message || "Missing or insufficient permissions.";
            syncErrorBanner();
          }
        );

        // 2. Subscribes to Bookings
        unsubscribeBookings = onSnapshot(
          query(collection(db, "bookings")),
          (snapshot) => {
            if (!isMounted) return;
            delete collectionErrors.bookings;
            syncErrorBanner();
            const list = [];
            snapshot.forEach((docSnap) => {
              list.push({ id: docSnap.id, data: docSnap.data() });
            });

            setRawBookings(list);
            setLoading(false);
            setLastRefreshed(new Date());
          },
          (err) => {
            console.warn("SAFE DIAGNOSTIC LOG — Firestore live bookings listener:", err?.message);
            collectionErrors.bookings = err?.message || "Missing or insufficient permissions.";
            syncErrorBanner();
            if (import.meta.env.DEV) {
              const localRequests = getLocalCancellationRequests();
              const localList = Object.entries(localRequests).map(([id, data]) => ({
                id,
                data,
              }));
              if (localList.length > 0) {
                setRawBookings((prev) => (prev.length > 0 ? prev : localList));
              }
            }
            if (isMounted) setLoading(false);
          }
        );

        // 3. Subscribes to Payments
        unsubscribePayments = onSnapshot(
          query(collection(db, "payments")),
          (snapshot) => {
            if (!isMounted) return;
            delete collectionErrors.payments;
            syncErrorBanner();
            const payList = [];
            snapshot.forEach((docSnap) => {
              payList.push(normalizeAdminPayment(docSnap.id, docSnap.data()));
            });
            setPayments(payList);
          },
          (err) => {
            console.warn("SAFE DIAGNOSTIC LOG — Firestore payments listener:", err?.message);
            collectionErrors.payments = err?.message || "Missing or insufficient permissions.";
            syncErrorBanner();
          }
        );

        // 4. Subscribes to Payments Review collection
        unsubscribeReviews = onSnapshot(
          query(collection(db, "payments_review")),
          (snapshot) => {
            if (!isMounted) return;
            delete collectionErrors.payments_review;
            syncErrorBanner();
            const revList = [];
            snapshot.forEach((docSnap) => {
              revList.push({ id: docSnap.id, ...docSnap.data() });
            });
            setPaymentsReview(revList);
          },
          (err) => {
            console.warn("SAFE DIAGNOSTIC LOG — Firestore payments_review listener:", err?.message);
            collectionErrors.payments_review = err?.message || "Missing or insufficient permissions.";
            syncErrorBanner();
          }
        );

        // 5. Subscribes to Contact Enquiries collection
        unsubscribeEnquiries = onSnapshot(
          query(collection(db, "contact_enquiries")),
          (snapshot) => {
            if (!isMounted) return;
            delete collectionErrors.contact_enquiries;
            syncErrorBanner();
            const list = [];
            snapshot.forEach((docSnap) => {
              list.push({ enquiryId: docSnap.id, ...docSnap.data() });
            });
            list.sort((a, b) => {
              const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
              const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
              return tB - tA;
            });
            setContactEnquiries(list);
          },
          (err) => {
            console.warn("SAFE DIAGNOSTIC LOG — Firestore contact_enquiries listener:", err?.message);
            collectionErrors.contact_enquiries = err?.message || "Missing or insufficient permissions.";
            syncErrorBanner();
          }
        );
      } catch (e) {
        console.error("Error setting up Firestore listeners:", e);
        if (isMounted) {
          setFirestoreError(e?.message || "Failed to initialize Firestore listeners.");
          setLoading(false);
        }
      }
    };

    startListeners();

    return () => {
      isMounted = false;
      unsubscribeBookings();
      unsubscribeUsers();
      unsubscribePayments();
      unsubscribeReviews();
      unsubscribeEnquiries();
    };
  }, [currentUser?.uid, syncTrigger]);

  // Compute normalized bookings with cross-referenced usersMap
  const bookings = useMemo(() => {
    const list = rawBookings.map(({ id, data }) => normalizeAdminBooking(id, data, usersMap));
    list.sort((a, b) => {
      const timeA = new Date(a.createdAt || 0).getTime();
      const timeB = new Date(b.createdAt || 0).getTime();
      return timeB - timeA;
    });
    return list;
  }, [rawBookings, usersMap]);

  // Compute live verified dashboard statistics (Zero fabrication)
  const dashboardStats = useMemo(() => {
    return calculateDashboardStatistics(bookings, payments);
  }, [bookings, payments]);

  const newEnquiriesCount = useMemo(() => {
    return contactEnquiries.filter((e) => (e.status || "New") === "New").length;
  }, [contactEnquiries]);

  // Pending cancellation list (Distinguishes active pending requests from reviewed records)
  const pendingCancellations = useMemo(() => {
    return bookings.filter(
      (b) =>
        b.cancellation?.status === "pending" ||
        (b.status === "cancellation_requested" && b.cancellation?.status !== "approved" && b.cancellation?.status !== "rejected")
    );
  }, [bookings]);

  // Manual Refresh & Sync Retry Handler
  // Refreshes auth token claims, fetches fresh snapshots, and re-subscribes listeners
  const handleManualRefresh = useCallback(async () => {
    setRefreshing(true);
    setFirestoreError(null);
    try {
      if (currentUser) {
        await currentUser.getIdToken(true);
      }
      const [bookingsSnap, usersSnap, paymentsSnap] = await Promise.all([
        getDocs(collection(db, "bookings")),
        getDocs(collection(db, "users")),
        getDocs(collection(db, "payments")),
      ]);

      const userMap = {};
      usersSnap.forEach((docSnap) => {
        const u = docSnap.data();
        userMap[docSnap.id] = {
          uid: docSnap.id,
          name: (u.displayName || u.name || u.fullName || "").trim(),
          phone: (u.phoneNumber || u.phone || u.contact || "").trim(),
          email: (u.email || "").trim(),
        };
      });
      setUsersMap(userMap);

      const raw = [];
      bookingsSnap.forEach((docSnap) => {
        raw.push({ id: docSnap.id, data: docSnap.data() });
      });
      setRawBookings(raw);

      const payList = [];
      paymentsSnap.forEach((docSnap) => {
        payList.push(normalizeAdminPayment(docSnap.id, docSnap.data()));
      });
      setPayments(payList);

      setLastRefreshed(new Date());
      setSyncTrigger((prev) => prev + 1);
    } catch (err) {
      console.warn("Manual refresh failed:", err);
      setFirestoreError(err?.message || "Firestore synchronization retry failed.");
    } finally {
      setTimeout(() => setRefreshing(false), 400);
    }
  }, [currentUser]);

  const handleSignOut = async () => {
    await adminLogout();
  };

  const handleBookingCreatedDirect = (newBooking) => {
    setRawBookings((prev) => [
      { id: newBooking.bookingId || `ZEN-DIR-${Date.now()}`, data: newBooking },
      ...prev,
    ]);
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] dark:bg-[#070D17] text-slate-900 dark:text-slate-100 selection:bg-[#E87B2C] selection:text-white font-sans antialiased">
      {/* 1. Collapsible Sidebar */}
      <AdminSidebar
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        pendingCancellationsCount={pendingCancellations.length}
        newEnquiriesCount={newEnquiriesCount}
        currentUser={currentUser}
        onSignOut={handleSignOut}
        isMobileOpen={isMobileNavOpen}
        onCloseMobile={() => setIsMobileNavOpen(false)}
      />

      {/* 2. Main Content Canvas */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <AdminHeader
          activeTab={activeTab}
          onTabChange={setActiveTab}
          pendingCancellations={pendingCancellations}
          lastRefreshed={lastRefreshed}
          onManualRefresh={handleManualRefresh}
          refreshing={refreshing}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenLogSale={() => setShowLogSaleModal(true)}
          currentUser={currentUser}
          onOpenMobileMenu={() => setIsMobileNavOpen(true)}
        />

        {/* View Content */}
        <main className="flex-1 overflow-y-auto">
          {firestoreError && (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center justify-between gap-3">
                <span>Firestore sync warning: {firestoreError}</span>
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold hover:bg-rose-700 transition-colors cursor-pointer shrink-0"
                >
                  Retry
                </button>
              </div>
            </div>
          )}
          {loading ? (
            <div className="max-w-4xl mx-auto p-12 text-center space-y-3">
              <div className="w-10 h-10 border-3 border-[#E87B2C]/20 border-t-[#E87B2C] rounded-full animate-spin mx-auto" />
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Connecting to Authoritative Firestore Engine...
              </p>
            </div>
          ) : (
            <>
              {(activeTab === "overview" || activeTab === "home") && (
                <HomeTab
                  bookings={bookings}
                  payments={payments}
                  statistics={dashboardStats}
                  onNavigateTab={setActiveTab}
                  onOpenLogSale={() => setShowLogSaleModal(true)}
                  onSelectBooking={setSelectedBooking}
                />
              )}

              {activeTab === "bookings" && (
                <BookingsTab
                  bookings={bookings}
                  onSelectBooking={setSelectedBooking}
                  externalSearch={searchQuery}
                />
              )}

              {activeTab === "cancellations" && (
                <CancellationsTab
                  bookings={bookings}
                  currentUser={currentUser}
                  onRefresh={handleManualRefresh}
                  onSelectBooking={setSelectedBooking}
                />
              )}

              {activeTab === "enquiries" && (
                <ContactEnquiriesTab enquiries={contactEnquiries} />
              )}

              {activeTab === "calendar" && (
                <CalendarTab
                  bookings={bookings}
                  onSelectBooking={setSelectedBooking}
                />
              )}

              {activeTab === "fleet" && (
                <FleetTab bookings={bookings} />
              )}

              {activeTab === "customers" && (
                <CustomersTab
                  bookings={bookings}
                  usersMap={usersMap}
                  onSelectBooking={setSelectedBooking}
                />
              )}

              {activeTab === "packages" && (
                <PackagesTab bookings={bookings} onSelectBooking={setSelectedBooking} />
              )}

              {activeTab === "payments" && (
                <PaymentsTab
                  payments={payments}
                  paymentsReview={paymentsReview}
                  bookings={bookings}
                  onSelectBooking={setSelectedBooking}
                />
              )}

              {activeTab === "analytics" && (
                <AnalyticsTab
                  bookings={bookings}
                  payments={payments}
                />
              )}

              {activeTab === "settings" && (
                <SettingsTab currentUser={currentUser} />
              )}
            </>
          )}
        </main>
      </div>

      {/* 3. Slide-over Booking Details Drawer */}
      <BookingDetailsDrawer
        booking={bookings.find((booking) => booking.id === selectedBooking?.id) ?? selectedBooking}
        isOpen={Boolean(selectedBooking)}
        onClose={() => setSelectedBooking(null)}
      />

      {/* 4. Log Sale Modal */}
      <LogSaleModal
        isOpen={showLogSaleModal}
        onClose={() => setShowLogSaleModal(false)}
        onBookingCreated={handleBookingCreatedDirect}
      />
    </div>
  );
}
