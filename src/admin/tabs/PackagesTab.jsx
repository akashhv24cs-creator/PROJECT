import { useState } from "react";
import { Plus, ChevronRight, MapPin, Tag } from "lucide-react";
import PackageUploadModal from "../modals/PackageUploadModal";

export default function PackagesTab() {
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [filterStatus, setFilterStatus] = useState("all");

  // Packages catalog (can be extended with Firestore destinations/tour_packages)
  const [packages, setPackages] = useState([
    {
      id: "pkg-coorg",
      title: "Coorg Coffee Trails & Abbey Falls",
      category: "Hill Station",
      status: "live",
      upcomingBatches: 6,
      startingPrice: 4999,
    },
    {
      id: "pkg-ooty",
      title: "Ooty & Nilgiri Mountain Railway Explorer",
      category: "Hill Station",
      status: "live",
      upcomingBatches: 8,
      startingPrice: 5499,
    },
    {
      id: "pkg-chikmagalur",
      title: "Chikmagalur Peak Trek & Mullayanagiri",
      category: "Adventure",
      status: "live",
      upcomingBatches: 5,
      startingPrice: 4299,
    },
    {
      id: "pkg-wayanad",
      title: "Wayanad Rainforest & Banasura Sagar Dam",
      category: "Nature",
      status: "live",
      upcomingBatches: 4,
      startingPrice: 5999,
    },
    {
      id: "pkg-hampi",
      title: "Hampi Heritage & Vijayanagara Architecture",
      category: "Heritage",
      status: "draft",
      upcomingBatches: 0,
      startingPrice: 6999,
    },
    {
      id: "pkg-tirupati",
      title: "Tirupati Balaji VIP Darshan Tour",
      category: "Pilgrimage",
      status: "live",
      upcomingBatches: 12,
      startingPrice: 3899,
    },
  ]);

  const filteredPackages =
    filterStatus === "all" ? packages : packages.filter((p) => p.status === filterStatus);

  const statusConfig = {
    draft: { bg: "bg-gray-100", text: "text-gray-700", label: "Draft" },
    live: { bg: "bg-emerald-50", text: "text-emerald-700", label: "Live" },
    rejected: { bg: "bg-rose-50", text: "text-rose-700", label: "Paused" },
  };

  const categoryColors = {
    Pilgrimage: "bg-orange-100 text-orange-800",
    Heritage: "bg-blue-100 text-blue-800",
    "Hill Station": "bg-emerald-100 text-emerald-800",
    Adventure: "bg-purple-100 text-purple-800",
    Nature: "bg-teal-100 text-teal-800",
  };

  const handleAddPackage = (newPkg) => {
    setPackages((prev) => [newPkg, ...prev]);
  };

  return (
    <div className="pb-24">
      {/* New Package CTA */}
      <section className="bg-white border-b border-[#E0E0E0] p-4 md:px-6">
        <div className="max-w-4xl mx-auto">
          <button
            onClick={() => setShowUploadModal(true)}
            className="w-full flex items-center justify-center gap-2 bg-[#E87B2C] text-white py-3 px-4 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-[#E87B2C]/90 transition-colors shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add New Package
          </button>
        </div>
      </section>

      {/* Filter Tabs */}
      <section className="bg-white border-b border-[#E0E0E0] px-4 py-2.5">
        <div className="max-w-4xl mx-auto flex gap-1.5 overflow-x-auto text-xs font-semibold">
          {["all", "live", "draft"].map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                filterStatus === status
                  ? "bg-[#2C2C2C] text-white"
                  : "bg-[#F0F0F0] text-[#808080] hover:text-[#2C2C2C]"
              }`}
            >
              {status === "all" ? "All Packages" : status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>
      </section>

      {/* Packages List */}
      <section className="max-w-4xl mx-auto px-4 py-4 md:px-6 space-y-3">
        {filteredPackages.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl border border-[#E0E0E0] text-xs text-[#808080]">
            No packages in this category.
          </div>
        ) : (
          filteredPackages.map((pkg) => (
            <div
              key={pkg.id}
              className="bg-white border border-[#E0E0E0] rounded-xl p-4 hover:border-[#E87B2C]/50 transition-colors cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="min-w-0">
                  <h3 className="font-semibold text-sm text-[#2C2C2C] truncate">
                    {pkg.title}
                  </h3>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                        categoryColors[pkg.category] || "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {pkg.category}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                        statusConfig[pkg.status]?.bg || "bg-gray-100"
                      } ${statusConfig[pkg.status]?.text || "text-gray-700"}`}
                    >
                      {statusConfig[pkg.status]?.label || pkg.status}
                    </span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-xs font-bold text-[#E87B2C] font-mono">
                    ₹{pkg.startingPrice?.toLocaleString("en-IN")}
                  </span>
                  <span className="text-[10px] text-[#808080] block">Starting fare</span>
                </div>
              </div>

              {pkg.status === "live" && (
                <div className="text-[11px] text-[#808080] pt-2 border-t border-[#F0F0F0]">
                  {pkg.upcomingBatches} upcoming departures scheduled
                </div>
              )}
            </div>
          ))
        )}
      </section>

      {/* Package Upload Modal */}
      <PackageUploadModal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        onSave={handleAddPackage}
      />
    </div>
  );
}

