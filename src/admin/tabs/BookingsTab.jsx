import { useState, useMemo } from "react";
import {
  Search,
  Filter,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  MapPin,
  Calendar,
  CreditCard,
  User,
  Phone,
  Mail,
  X,
  Download,
  IndianRupee,
} from "lucide-react";
import { formatINR, formatDisplayDate } from "../services/adminData.service";

export default function BookingsTab({
  bookings = [],
  onSelectBooking,
  externalSearch = "",
}) {
  const [search, setSearch] = useState(externalSearch);
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [sortField, setSortField] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Sync external search from header if updated
  useMemo(() => {
    if (externalSearch && externalSearch !== search) {
      setSearch(externalSearch);
    }
  }, [externalSearch]);

  // Filter & Search Logic
  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      // 1. Status Filter
      if (statusFilter !== "all") {
        if (statusFilter === "cancellation_requested") {
          if (b.status !== "cancellation_requested" && b.cancellation?.status !== "pending") return false;
        } else if (b.status !== statusFilter) {
          return false;
        }
      }

      // 2. Payment Filter
      if (paymentFilter !== "all") {
        if (b.paymentStatus !== paymentFilter) return false;
      }

      // 3. Search Filter
      if (!search.trim()) return true;
      const q = search.toLowerCase().trim();
      const code = (b.bookingId || b.id || "").toLowerCase();
      const name = (b.customerName || "").toLowerCase();
      const phone = (b.customerPhone || "").toLowerCase();
      const email = (b.customerEmail || "").toLowerCase();
      const dest = (b.destination || "").toLowerCase();
      const origin = (b.pickupLocation || "").toLowerCase();
      const vehicle = (b.selectedVehicle?.name || "").toLowerCase();

      return (
        code.includes(q) ||
        name.includes(q) ||
        phone.includes(q) ||
        email.includes(q) ||
        dest.includes(q) ||
        origin.includes(q) ||
        vehicle.includes(q)
      );
    });
  }, [bookings, statusFilter, paymentFilter, search]);

  // Sorting
  const sortedBookings = useMemo(() => {
    return [...filteredBookings].sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      if (sortField === "travelDate" || sortField === "createdAt") {
        valA = new Date(valA || 0).getTime();
        valB = new Date(valB || 0).getTime();
      } else if (sortField === "totalFare") {
        valA = Number(valA || 0);
        valB = Number(valB || 0);
      } else if (sortField === "customerName") {
        valA = String(valA || "").toLowerCase();
        valB = String(valB || "").toLowerCase();
      }

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [filteredBookings, sortField, sortOrder]);

  // Pagination
  const totalPages = Math.ceil(sortedBookings.length / pageSize) || 1;
  const paginatedBookings = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedBookings.slice(start, start + pageSize);
  }, [sortedBookings, currentPage, pageSize]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  const handleExportCSV = () => {
    const headers = [
      "Booking ID",
      "Customer Name",
      "Phone",
      "Email",
      "Origin",
      "Destination",
      "Vehicle",
      "Travel Date",
      "Fare",
      "Payment Status",
      "Status",
      "Source",
    ];

    const rows = sortedBookings.map((b) => [
      `"${b.bookingId || b.id}"`,
      `"${b.customerName}"`,
      `"${b.customerPhone}"`,
      `"${b.customerEmail}"`,
      `"${b.pickupLocation}"`,
      `"${b.destination}"`,
      `"${b.selectedVehicle?.name}"`,
      `"${b.travelDate || ""}"`,
      b.totalFare,
      `"${b.paymentStatus}"`,
      `"${b.status}"`,
      `"${b.bookingSource}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `zenera_bookings_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Page Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">
            Reservations Directory
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time Firestore booking logs across Web, Mobile & Direct Channels
          </p>
        </div>

        <button
          onClick={handleExportCSV}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-2xs self-start sm:self-auto cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Filter and Search Bar Card */}
      <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Filter by customer, phone, route, ID..."
              className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#E87B2C]"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Payment Status Dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-400">Payment:</span>
            <select
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#E87B2C]"
            >
              <option value="all">All Payments</option>
              <option value="completed">Completed / Paid</option>
              <option value="pending">Pending Payment</option>
              <option value="refunded">Refunded</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs font-semibold">
          {[
            { id: "all", label: "All Bookings", count: bookings.length },
            { id: "confirmed", label: "Confirmed", count: bookings.filter((b) => b.status === "confirmed").length },
            { id: "pending", label: "Pending", count: bookings.filter((b) => b.status === "pending").length },
            { id: "cancellation_requested", label: "Cancellation Requests", count: bookings.filter((b) => b.cancellation?.status === "pending" || b.status === "cancellation_requested").length },
            { id: "completed", label: "Completed", count: bookings.filter((b) => b.status === "completed").length },
            { id: "cancelled", label: "Cancelled", count: bookings.filter((b) => b.status === "cancelled").length },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setStatusFilter(tab.id);
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-[#E87B2C] text-white shadow-xs"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  statusFilter === tab.id ? "bg-white/20 text-white" : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Table Section */}
      <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            {/* Table Header */}
            <thead className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-3 px-4">Booking ID</th>
                <th
                  onClick={() => handleSort("customerName")}
                  className="py-3 px-4 cursor-pointer hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <div className="flex items-center gap-1">
                    Customer
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-4">Route</th>
                <th className="py-3 px-4">Vehicle</th>
                <th
                  onClick={() => handleSort("travelDate")}
                  className="py-3 px-4 cursor-pointer hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <div className="flex items-center gap-1">
                    Travel Date
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort("totalFare")}
                  className="py-3 px-4 cursor-pointer hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <div className="flex items-center gap-1">
                    Fare
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
              {paginatedBookings.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-400">
                    No reservations match your filter criteria.
                  </td>
                </tr>
              ) : (
                paginatedBookings.map((b) => {
                  const isCancelled = b.status === "cancelled" || b.cancellation?.status === "approved";
                  const isPendingCancel = b.cancellation?.status === "pending" || b.status === "cancellation_requested";

                  return (
                    <tr
                      key={b.id || b.bookingId}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors group cursor-pointer"
                      onClick={() => onSelectBooking && onSelectBooking(b)}
                    >
                      {/* Booking ID */}
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-white">
                        #{b.bookingId || b.id}
                      </td>

                      {/* Customer */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {b.customerName}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {b.customerPhone !== "Not provided" ? b.customerPhone : b.customerEmail}
                        </div>
                      </td>

                      {/* Route */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {b.destination}
                          </span>
                          {(b.actualDistanceKm || b.routeDistanceKm || b.distanceKm) && (
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-orange/10 text-[#E87B2C]">
                              {b.actualDistanceKm || b.routeDistanceKm || b.distanceKm} km
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[160px]">
                          From: {b.pickupLocation}
                        </div>
                      </td>

                      {/* Vehicle */}
                      <td className="py-3.5 px-4">
                        <span className="font-medium text-slate-800 dark:text-slate-200 block">
                          {b.selectedVehicle?.name}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {b.passengers} {b.passengers === 1 ? "seat" : "seats"}
                        </span>
                      </td>

                      {/* Travel Date */}
                      <td className="py-3.5 px-4">
                        <span className="font-medium block">
                          {formatDisplayDate(b.travelDate)}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {b.travelTime}
                        </span>
                      </td>

                      {/* Fare */}
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-white">
                        {formatINR(b.totalFare)}
                      </td>

                      {/* Payment Status */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                            b.paymentStatus === "completed"
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                              : b.paymentStatus === "refunded"
                              ? "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400"
                              : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"
                          }`}
                        >
                          {b.paymentStatus}
                        </span>
                      </td>

                      {/* Booking Status */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                            b.status === "confirmed"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                              : isCancelled
                              ? "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300"
                              : isPendingCancel
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                              : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {isPendingCancel ? "Review Cancel" : b.status}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectBooking && onSelectBooking(b);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          title="View dossier"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span>
              Showing {sortedBookings.length > 0 ? (currentPage - 1) * pageSize + 1 : 0} to{" "}
              {Math.min(currentPage * pageSize, sortedBookings.length)} of {sortedBookings.length} records
            </span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="ml-2 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-700 dark:text-slate-300"
            >
              <option value="10">10 / page</option>
              <option value="25">25 / page</option>
              <option value="50">50 / page</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 self-end sm:self-auto">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-mono font-medium">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-30 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
