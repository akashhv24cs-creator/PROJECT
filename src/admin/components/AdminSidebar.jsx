import { useState } from "react";
import {
  LayoutDashboard,
  CalendarDays,
  AlertCircle,
  Car,
  Users,
  Package,
  CreditCard,
  BarChart3,
  Settings,
  BookOpen,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Compass,
  X,
  MessageSquare,
} from "lucide-react";

export const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "bookings", label: "Bookings", icon: BookOpen },
  { id: "cancellations", label: "Cancellations", icon: AlertCircle, hasBadge: true },
  { id: "enquiries", label: "Contact Enquiries", icon: MessageSquare, hasEnquiryBadge: true },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "fleet", label: "Fleet Management", icon: Car },
  { id: "customers", label: "Customers", icon: Users },
  { id: "packages", label: "Packages", icon: Package },
  { id: "payments", label: "Payments", icon: CreditCard },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function AdminSidebar({
  activeTab,
  onTabChange,
  pendingCancellationsCount = 0,
  newEnquiriesCount = 0,
  currentUser,
  onSignOut,
  isMobileOpen = false,
  onCloseMobile,
}) {
  const [collapsed, setCollapsed] = useState(false);

  const handleSelectTab = (tabId) => {
    onTabChange(tabId);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {/* Mobile Drawer Overlay */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed lg:sticky top-0 left-0 h-screen z-50 bg-[#0F172A] text-slate-300 flex flex-col border-r border-slate-800 transition-all duration-300 select-none ${
          collapsed ? "w-20" : "w-64"
        } ${
          isMobileOpen
            ? "translate-x-0"
            : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#E87B2C] to-[#C96216] flex items-center justify-center shrink-0 shadow-md shadow-[#E87B2C]/20">
              <Compass className="w-5 h-5 text-white animate-spin-slow" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="font-bold text-base text-white tracking-tight flex items-center gap-1.5 font-display">
                  Zenera <span className="text-[#E87B2C] text-xs font-semibold px-1.5 py-0.5 rounded bg-[#E87B2C]/15 border border-[#E87B2C]/30">OPS</span>
                </span>
                <p className="text-[10px] text-slate-400 truncate uppercase tracking-widest font-medium">
                  Travel Management
                </p>
              </div>
            )}
          </div>

          {/* Desktop collapse toggle */}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex p-1.5 text-slate-400 hover:text-white hover:bg-slate-800/60 rounded-lg transition-colors cursor-pointer"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>

          {/* Mobile close button */}
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Items List */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 scrollbar-thin scrollbar-thumb-slate-800">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id || (activeTab === "home" && item.id === "overview");
            const badgeCount = item.hasBadge
              ? pendingCancellationsCount
              : item.hasEnquiryBadge
              ? newEnquiriesCount
              : 0;

            return (
              <button
                key={item.id}
                onClick={() => handleSelectTab(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-xs transition-all relative group cursor-pointer ${
                  isActive
                    ? "bg-[#E87B2C] text-white shadow-md shadow-[#E87B2C]/25 font-semibold"
                    : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 transition-transform ${
                    isActive ? "text-white" : "text-slate-400 group-hover:text-slate-200"
                  }`}
                />

                {!collapsed && (
                  <span className="truncate flex-1 text-left">{item.label}</span>
                )}

                {/* Badge indicator */}
                {badgeCount > 0 && (
                  <span
                    className={`shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                      isActive
                        ? "bg-white text-[#E87B2C]"
                        : "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}

                {/* Collapsed hover tooltip */}
                {collapsed && (
                  <div className="absolute left-full ml-2 px-2.5 py-1 bg-slate-900 text-white text-xs rounded-lg shadow-xl border border-slate-800 opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap z-50 transition-opacity">
                    {item.label}
                    {badgeCount > 0 && ` (${badgeCount})`}
                  </div>
                )}
              </button>
            );
          })}
        </nav>

        {/* Admin Profile & Logout Section */}
        <div className="p-3 border-t border-slate-800/80 bg-slate-900/40">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 text-[#E87B2C] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>

            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">
                  {currentUser?.email ? currentUser.email.split("@")[0] : "Administrator"}
                </p>
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[10px] text-slate-400 font-mono">Master Admin</span>
                </div>
              </div>
            )}

            <button
              onClick={onSignOut}
              title="Sign Out of Admin Console"
              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

