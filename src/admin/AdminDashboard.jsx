import { useState, useEffect } from "react";
import { LogOut, ShieldCheck, RefreshCw } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { adminLogout } from "./adminAuth.service";
import AdminNavigation from "./navigation";
import HomeTab from "./tabs/HomeTab";
import BookingsTab from "./tabs/BookingsTab";
import CancellationsTab from "./tabs/CancellationsTab";
import CalendarTab from "./tabs/CalendarTab";
import PackagesTab from "./tabs/PackagesTab";
import { db } from "../config/firebase";
import { collection, query, onSnapshot, orderBy } from "firebase/firestore";
import { sanitizeBookingData, getLocalCancellationRequests } from "../services/booking.service";

export default function AdminDashboard() {
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState("home");
  const [bookings, setBookings] = useState([]);
  const [pendingCancellations, setPendingCancellations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastRefreshed, setLastRefreshed] = useState(new Date());

  // Real-time Firestore synchronization
  useEffect(() => {
    setLoading(true);

    let unsubscribe = () => {};

    try {
      const bookingsRef = collection(db, "bookings");
      const q = query(bookingsRef);

      unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const list = [];
          snapshot.forEach((docSnap) => {
            list.push(sanitizeBookingData(docSnap.id, docSnap.data()));
          });

          // Sort by creation date descending
          list.sort((a, b) => {
            const timeA = new Date(a.createdAt || 0).getTime();
            const timeB = new Date(b.createdAt || 0).getTime();
            return timeB - timeA;
          });

          setBookings(list);

          // Filter pending cancellations
          const pendings = list.filter(
            (b) =>
              b.cancellation?.status === "pending" ||
              b.status === "cancellation_requested"
          );
          setPendingCancellations(pendings);
          setLoading(false);
          setLastRefreshed(new Date());
        },
        (err) => {
          console.warn("SAFE DIAGNOSTIC LOG — Firestore live listener in admin dashboard:", err?.message);
          // In development fallback, check local cancellation requests
          if (import.meta.env.DEV) {
            const localRequests = getLocalCancellationRequests();
            const localList = Object.entries(localRequests).map(([id, data]) =>
              sanitizeBookingData(id, data)
            );
            setPendingCancellations(localList);
          }
          setLoading(false);
        }
      );
    } catch (e) {
      console.error("Error setting up admin dashboard listener:", e);
      setLoading(false);
    }

    return () => {
      unsubscribe();
    };
  }, []);

  const handleManualRefresh = () => {
    setLastRefreshed(new Date());
  };

  const handleSignOut = async () => {
    await adminLogout();
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F4F0] text-[#2C2C2C] selection:bg-[#E87B2C] selection:text-white">
      {/* Header matching original operator dashboard */}
      <header className="bg-white border-b border-[#E0E0E0] px-4 py-3 md:px-6 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold font-display text-[#2C2C2C] tracking-tight">
                Zenera
              </h1>
              <span className="hidden sm:inline-block text-xs font-semibold px-2 py-0.5 bg-[#E87B2C]/10 text-[#E87B2C] rounded-full">
                Operator Dashboard
              </span>
            </div>
            <p className="text-[11px] text-[#808080] hidden sm:block">
              Connected: {currentUser?.email || "Administrator"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-[#F0F0F0] px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#2C2C2C]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#E87B2C]" />
              <span className="text-[11px] font-bold">Pro Admin</span>
            </div>

            <button
              onClick={handleSignOut}
              title="Sign Out of Admin Console"
              className="p-1.5 text-[#808080] hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="max-w-4xl mx-auto p-8 text-center">
            <div className="w-8 h-8 border-2 border-[#E87B2C]/20 border-t-[#E87B2C] rounded-full animate-spin mx-auto mb-3" />
            <p className="text-xs text-[#808080]">Synchronizing with Firestore Database...</p>
          </div>
        ) : (
          <>
            {activeTab === "home" && (
              <HomeTab
                bookings={bookings}
                pendingCancellations={pendingCancellations}
                onNavigateTab={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === "bookings" && (
              <BookingsTab bookings={bookings} />
            )}

            {activeTab === "cancellations" && (
              <CancellationsTab
                pendingCancellations={pendingCancellations}
                onRefresh={handleManualRefresh}
              />
            )}

            {activeTab === "calendar" && (
              <CalendarTab bookings={bookings} />
            )}

            {activeTab === "packages" && (
              <PackagesTab />
            )}
          </>
        )}
      </main>

      {/* Navigation Tabs Bar */}
      <AdminNavigation
        activeTab={activeTab}
        onTabChange={setActiveTab}
        pendingCancellationsCount={pendingCancellations.length}
      />
    </div>
  );
}

