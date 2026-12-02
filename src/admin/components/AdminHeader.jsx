import { useState } from "react";
import {
  Menu,
  Search,
  Bell,
  RefreshCw,
  Plus,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import { NAV_ITEMS } from "./AdminSidebar";

export default function AdminHeader({
  activeTab,
  onTabChange,
  pendingCancellations = [],
  lastRefreshed,
  onManualRefresh,
  refreshing = false,
  searchQuery,
  onSearchChange,
  onOpenLogSale,
  currentUser,
  onOpenMobileMenu,
}) {
  const [showNotifications, setShowNotifications] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) || {
    label: activeTab === "home" ? "Overview" : activeTab,
  };

  const pendingCount = pendingCancellations.length;

  return (
    <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#0E1726]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
        {/* Left: Mobile Toggle & Page Title / Breadcrumbs */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            {/* Breadcrumb */}
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 font-medium">
              <span>Zenera Trips</span>
              <span>/</span>
              <span className="text-[#E87B2C] font-semibold">Console</span>
              <span>/</span>
              <span className="text-slate-600 dark:text-slate-300 capitalize">{currentNav.label}</span>
            </div>

            <h1 className="text-base lg:text-lg font-bold text-slate-900 dark:text-white tracking-tight truncate font-display">
              {currentNav.label}
            </h1>
          </div>
        </div>

        {/* Center / Search Bar */}
        <div className="hidden md:flex flex-1 max-w-md mx-2">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search bookings, customers, routes, IDs..."
              className="w-full pl-9 pr-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:border-[#E87B2C] focus:bg-white dark:focus:bg-slate-900 transition-all"
            />
          </div>
        </div>

        {/* Right: Sync Status, Quick Action, Notifications & User */}
        <div className="flex items-center gap-2 lg:gap-3 shrink-0">
          {/* Real-time synchronization pill */}
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/60 text-[11px]">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="text-slate-600 dark:text-slate-300 font-medium">Live Synced</span>
            <button
              onClick={onManualRefresh}
              disabled={refreshing}
              title="Force re-synchronize with Firestore"
              className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-transform active:rotate-180 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${refreshing ? "animate-spin text-[#E87B2C]" : ""}`} />
            </button>
          </div>

          {/* Quick Action: Log a Sale */}
          <button
            onClick={onOpenLogSale}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E87B2C] hover:bg-[#d96f21] text-white text-xs font-semibold shadow-xs hover:shadow-md transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Log a Sale</span>
          </button>

          {/* Notification Bell with Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="p-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors relative cursor-pointer"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {pendingCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              )}
            </button>

            {/* Notification Dropdown */}
            {showNotifications && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowNotifications(false)}
                />
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#0F172A] rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-4 z-50 animate-in fade-in zoom-in-95">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-3">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Operations Alerts
                    </span>
                    <span className="text-[10px] font-semibold text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-full">
                      {pendingCount} Pending
                    </span>
                  </div>

                  {pendingCount === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-1.5" />
                      All cancellation requests processed
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {pendingCancellations.slice(0, 4).map((b) => (
                        <div
                          key={b.id || b.bookingId}
                          onClick={() => {
                            onTabChange("cancellations");
                            setShowNotifications(false);
                          }}
                          className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-amber-50 dark:hover:bg-amber-950/30 border border-slate-200/60 dark:border-slate-700/40 cursor-pointer transition-colors"
                        >
                          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                            <span>#{b.bookingId || b.id}</span>
                            <span className="text-amber-600 font-mono text-[10px]">Awaiting Review</span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {b.customerName || "Customer"} • {b.destination}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {pendingCount > 0 && (
                    <button
                      onClick={() => {
                        onTabChange("cancellations");
                        setShowNotifications(false);
                      }}
                      className="w-full mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-center text-[11px] font-bold text-[#E87B2C] hover:underline flex items-center justify-center gap-1 cursor-pointer"
                    >
                      View All Cancellation Requests <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

