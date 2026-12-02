import { useState, useMemo } from "react";
import { usePackages, savePackageToFirestore } from "../../services/package.service";
import {
  Package,
  Plus,
  Compass,
  MapPin,
  Calendar,
  Car,
  CheckCircle,
  Tag,
  Search,
  ExternalLink,
} from "lucide-react";
import PackageUploadModal from "../modals/PackageUploadModal";
import { formatINR, formatDisplayDate } from "../services/adminData.service";

export default function PackagesTab({ bookings = [], onSelectBooking }) {
  const { packages: packagesList, loading: packagesLoading, error: packagesError, refresh: refreshPackages } = usePackages();
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [showUploadModal, setShowUploadModal] = useState(false);

  const packageBookings = useMemo(
    () => (bookings || []).filter((b) => b.isPackageBooking),
    [bookings]
  );

  const categories = useMemo(() => {
    const set = new Set();
    packagesList.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [packagesList]);

  const filteredPackages = useMemo(() => {
    return packagesList.filter((p) => {
      if (categoryFilter !== "all" && p.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        return (
          p.name.toLowerCase().includes(q) ||
          p.destination.toLowerCase().includes(q) ||
          (p.tagline && p.tagline.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [packagesList, categoryFilter, search]);

  const handleAddNewPackage = async (newPkg) => {
    try {
      await savePackageToFirestore(newPkg);
      await refreshPackages();
    } catch (err) {
      console.error("Failed to persist package to Firestore:", err);
      alert("Failed to save package to Firestore. Ensure you have admin permissions.");
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">
            Curated Tour Packages
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Pre-packaged outstation itineraries with dedicated chauffeur and sightseeing routes
          </p>
        </div>

        <button
          onClick={() => setShowUploadModal(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E87B2C] hover:bg-[#d96f21] text-white text-xs font-bold shadow-xs hover:shadow-md transition-all self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create New Package</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-semibold">
          <button
            onClick={() => setCategoryFilter("all")}
            className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
              categoryFilter === "all"
                ? "bg-[#E87B2C] text-white shadow-xs font-bold"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900"
            }`}
          >
            All Packages ({packagesList.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all cursor-pointer ${
                categoryFilter === cat
                  ? "bg-[#E87B2C] text-white shadow-xs font-bold"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search destination, package..."
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#E87B2C]"
          />
        </div>
      </div>

      {/* Packages Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredPackages.map((pkg) => (
          <div
            key={pkg.id}
            className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xs hover:border-[#E87B2C]/50 transition-all flex flex-col justify-between space-y-4"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                  {pkg.category}
                </span>
                {pkg.badge && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E87B2C]/10 text-[#E87B2C] border border-[#E87B2C]/30">
                    {pkg.badge}
                  </span>
                )}
              </div>

              <h3 className="font-bold text-base text-slate-900 dark:text-white font-display">
                {pkg.name}
              </h3>
              <p className="text-xs text-slate-500 mt-1 italic">
                "{pkg.tagline || `Exclusive curated tour to ${pkg.destination}`}"
              </p>

              <div className="mt-4 space-y-2 text-xs">
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <Calendar className="w-3.5 h-3.5 text-[#E87B2C]" />
                  <span>Duration: {pkg.duration}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <Car className="w-3.5 h-3.5 text-blue-500" />
                  <span>Suggested: {pkg.suggestedVehicle}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <MapPin className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{pkg.distance}</span>
                </div>
              </div>

              {/* Major Stops preview */}
              {pkg.majorDestinations?.length > 0 && (
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1.5">
                    Major Attractions Included
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {pkg.majorDestinations.slice(0, 4).map((d, i) => (
                      <span
                        key={i}
                        className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                      >
                        {d}
                      </span>
                    ))}
                    {pkg.majorDestinations.length > 4 && (
                      <span className="text-[10px] text-slate-400">
                        +{pkg.majorDestinations.length - 4} more
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-[10px] text-slate-400">
                Best: {pkg.bestTime ? pkg.bestTime.split("(")[0] : "All Year"}
              </span>
              <a
                href={`/packages/${pkg.id}`}
                target="_blank"
                rel="noreferrer"
                className="text-[#E87B2C] hover:underline font-semibold flex items-center gap-1"
              >
                View Public Page <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        ))}
      </div>

      {/* Package Bookings Section */}
      <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold font-display text-slate-900 dark:text-white">
              Package Bookings ({packageBookings.length})
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Live bookings linked to curated tour packages
            </p>
          </div>
        </div>
        {packageBookings.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No package bookings recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-2.5 px-4">Booking ID</th>
                  <th className="py-2.5 px-4">Package / Destination</th>
                  <th className="py-2.5 px-4">Customer</th>
                  <th className="py-2.5 px-4">Travel Date</th>
                  <th className="py-2.5 px-4">Total Fare</th>
                  <th className="py-2.5 px-4">Booking Status</th>
                  <th className="py-2.5 px-4">Payment Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {packageBookings.map((b) => (
                  <tr
                    key={b.id || b.bookingId}
                    onClick={() => onSelectBooking && onSelectBooking(b)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {b.bookingId || b.id}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-800 dark:text-slate-200">
                      {b.packageName || b.destination}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                      {b.customerName}
                    </td>
                    <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400">
                      {formatDisplayDate(b.travelDate)}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 dark:text-white">
                      {formatINR(b.totalFare)}
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {b.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          b.paymentStatus === "completed"
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : b.paymentStatus === "failed"
                            ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                            : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {b.paymentStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Package Upload Modal */}
      <PackageUploadModal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        onSave={handleAddNewPackage}
      />
    </div>
  );
}
