import { useState, useMemo } from "react";
import {
  Users,
  Search,
  Phone,
  Mail,
  Calendar,
  IndianRupee,
  ChevronRight,
  Eye,
  CheckCircle2,
  XCircle,
  X,
  User,
  ArrowUpDown,
} from "lucide-react";
import { groupCustomerProfiles, formatINR, formatDisplayDate } from "../services/adminData.service";

export default function CustomersTab({ bookings = [], onSelectBooking, usersMap = {} }) {
  const [search, setSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [sortField, setSortField] = useState("totalBookings");
  const [sortOrder, setSortOrder] = useState("desc");

  // Aggregate real customer profiles from actual bookings and users collection
  const customers = useMemo(() => {
    return groupCustomerProfiles(bookings, usersMap);
  }, [bookings, usersMap]);

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase().trim();
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
      );
    });
  }, [customers, search]);

  const sortedCustomers = useMemo(() => {
    return [...filteredCustomers].sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      if (typeof valA === "string") valA = valA.toLowerCase();
      if (typeof valB === "string") valB = valB.toLowerCase();

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [filteredCustomers, sortField, sortOrder]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">
            Customer Directory
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Aggregated travel history, lifetime booking volume & payment records
          </p>
        </div>

        <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 self-start sm:self-auto">
          {customers.length} Unique Travelers
        </span>
      </div>

      {/* Search Input Bar */}
      <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs flex items-center justify-between gap-4">
        <div className="relative w-full max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, phone, or email..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#E87B2C]"
          />
        </div>
      </div>

      {/* Customer Table */}
      <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <tr>
                <th
                  onClick={() => handleSort("name")}
                  className="py-3 px-4 cursor-pointer hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <div className="flex items-center gap-1">
                    Customer Name
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-4">Contact Info</th>
                <th
                  onClick={() => handleSort("totalBookings")}
                  className="py-3 px-4 cursor-pointer hover:text-slate-700 dark:hover:text-slate-200 text-center"
                >
                  <div className="flex items-center justify-center gap-1">
                    Total Bookings
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-4 text-center">Confirmed</th>
                <th className="py-3 px-4 text-center">Cancelled</th>
                <th
                  onClick={() => handleSort("totalPaidAmount")}
                  className="py-3 px-4 cursor-pointer hover:text-slate-700 dark:hover:text-slate-200 text-right"
                >
                  <div className="flex items-center justify-end gap-1">
                    Total Paid
                    <ArrowUpDown className="w-3 h-3" />
                  </div>
                </th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
              {sortedCustomers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    No customer records found.
                  </td>
                </tr>
              ) : (
                sortedCustomers.map((customer) => (
                  <tr
                    key={customer.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors group cursor-pointer"
                    onClick={() => setSelectedCustomer(customer)}
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-[#E87B2C]/10 text-[#E87B2C] flex items-center justify-center text-xs font-bold uppercase shrink-0">
                          {customer.name.charAt(0)}
                        </div>
                        <span>{customer.name}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="text-slate-800 dark:text-slate-200 font-mono text-[11px]">
                        {customer.phone}
                      </div>
                      <div className="text-slate-400 text-[10px] truncate max-w-[180px]">
                        {customer.email}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-900 dark:text-white">
                      {customer.totalBookings}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span className="font-mono text-emerald-600 font-semibold">
                        {customer.confirmedTrips}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <span className="font-mono text-slate-400">
                        {customer.cancelledTrips}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right font-mono font-bold text-[#E87B2C]">
                      {formatINR(customer.totalPaidAmount)}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedCustomer(customer);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Travel History Drawer */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
          <div
            onClick={() => setSelectedCustomer(null)}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
          />

          <div className="relative w-full max-w-lg bg-white dark:bg-[#0F172A] shadow-2xl border-l border-slate-200 dark:border-slate-800 h-full flex flex-col z-10 animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/60 dark:bg-slate-900/60">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#E87B2C] text-white flex items-center justify-center font-bold text-sm uppercase">
                  {selectedCustomer.name.charAt(0)}
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white font-display">
                    {selectedCustomer.name}
                  </h3>
                  <p className="text-xs text-slate-400 font-mono">
                    {selectedCustomer.phone} • {selectedCustomer.email}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedCustomer(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Customer Stats Cards */}
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 grid grid-cols-3 gap-3 text-center text-xs">
              <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200/60 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Lifetime Trips</span>
                <span className="text-lg font-bold font-mono text-slate-900 dark:text-white">
                  {selectedCustomer.totalBookings}
                </span>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200/60 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Confirmed</span>
                <span className="text-lg font-bold font-mono text-emerald-600">
                  {selectedCustomer.confirmedTrips}
                </span>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200/60 dark:border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Lifetime Spend</span>
                <span className="text-lg font-bold font-mono text-[#E87B2C]">
                  {formatINR(selectedCustomer.totalPaidAmount)}
                </span>
              </div>
            </div>

            {/* Trip List */}
            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Complete Booking History
              </h4>

              {selectedCustomer.bookings.map((trip) => (
                <div
                  key={trip.id || trip.bookingId}
                  onClick={() => {
                    if (onSelectBooking) onSelectBooking(trip);
                  }}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-[#E87B2C] transition-all cursor-pointer bg-white dark:bg-slate-900/60 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-900 dark:text-white">
                      {trip.pickupLocation} → {trip.destination}
                    </span>
                    <span className="font-mono text-[#E87B2C]">
                      {formatINR(trip.totalFare)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Date: {formatDisplayDate(trip.travelDate)}</span>
                    <span className="capitalize font-semibold text-slate-700 dark:text-slate-300">
                      {trip.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

