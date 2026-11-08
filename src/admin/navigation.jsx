import { Home, Package, Calendar, BookOpen, AlertCircle } from "lucide-react";

export default function AdminNavigation({ activeTab, onTabChange, pendingCancellationsCount = 0 }) {
  const tabs = [
    { id: "home", label: "Home", icon: Home },
    { id: "bookings", label: "Bookings", icon: BookOpen },
    { 
      id: "cancellations", 
      label: "Cancellations", 
      icon: AlertCircle,
      badge: pendingCancellationsCount > 0 ? pendingCancellationsCount : null
    },
    { id: "calendar", label: "Calendar", icon: Calendar },
    { id: "packages", label: "Packages", icon: Package },
  ];

  return (
    <nav className="border-t border-[#E0E0E0] bg-white sticky bottom-0 z-40">
      <div className="flex max-w-4xl mx-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`flex-1 flex flex-col items-center justify-center py-3 px-2 border-t-2 transition-colors relative cursor-pointer ${
                isActive
                  ? "border-[#E87B2C] text-[#E87B2C]"
                  : "border-transparent text-[#808080] hover:text-[#2C2C2C]"
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5 mb-1" />
                {tab.badge && (
                  <span className="absolute -top-1 -right-2 px-1.5 py-0.2 bg-[#E87B2C] text-white text-[9px] font-bold rounded-full">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className="text-xs font-medium">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

