import { useState, useMemo } from "react";
import {
  CreditCard,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  IndianRupee,
  RefreshCw,
  ArrowUpDown,
  Download,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";
import { formatINR, formatDisplayDate } from "../services/adminData.service";

export default function PaymentsTab({
  payments = [],
  paymentsReview = [],
  bookings = [],
  onSelectBooking,
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortField, setSortField] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");

  // Merge payment documents with corresponding booking metadata
  const combinedLedger = useMemo(() => {
    const list = [];
    const paymentMap = new Set();

    // 1. Add records from /payments collection
    payments.forEach((p) => {
      const relatedBooking = bookings.find(
        (b) => (b.bookingId || b.id) === p.bookingId
      );

      list.push({
        id: p.id || p.paymentId,
        paymentId: p.razorpayPaymentId || p.paymentId || "Direct Record",
        orderId: p.razorpayOrderId || "N/A",
        bookingId: p.bookingId,
        amount: Number(p.amount || 0),
        status: p.status, // "completed", "pending", "failed"
        refundStatus: p.refundStatus || "none",
        refundAmount: Number(p.refundAmount || 0),
        customerName: relatedBooking?.customerName || "Customer",
        customerPhone: relatedBooking?.customerPhone || "N/A",
        destination: relatedBooking?.destination || "Outstation Trip",
        createdAt: p.createdAt,
        rawBooking: relatedBooking || null,
      });

      if (p.bookingId) paymentMap.add(p.bookingId);
    });

    // 2. Add confirmed direct bookings or bookings with verified payment not already in /payments
    bookings.forEach((b) => {
      const code = b.bookingId || b.id;
      if (!paymentMap.has(code)) {
        const hasVerifiedPayment =
          b.paymentStatus === "completed" ||
          (b.isDirectSale && b.status === "confirmed");
        if (hasVerifiedPayment) {
          list.push({
            id: `pay_b_${code}`,
            paymentId: b.paymentId || (b.isDirectSale ? "Direct Cash / UPI" : "Online Gateway"),
            orderId: b.razorpayOrderId || "Direct",
            bookingId: code,
            amount: Number(b.advanceAmount || b.totalFare || 0),
            status: "completed",
            refundStatus: b.cancellation?.refundStatus || "none",
            refundAmount: Number(b.cancellation?.refundAmount || 0),
            customerName: b.customerName,
            customerPhone: b.customerPhone,
            destination: b.destination,
            createdAt: b.createdAt,
            rawBooking: b,
          });
        }
      }
    });

    return list;
  }, [payments, bookings]);

  // Filters & search
  const filteredLedger = useMemo(() => {
    return combinedLedger.filter((item) => {
      if (statusFilter !== "all") {
        if (statusFilter === "refunded") {
          if (item.refundStatus !== "completed" && item.refundAmount <= 0) return false;
        } else if (statusFilter === "completed") {
          if (item.status !== "completed" && item.status !== "paid") return false;
        } else if (item.status !== statusFilter) {
          return false;
        }
      }

      if (!search.trim()) return true;
      const q = search.toLowerCase().trim();
      return (
        item.bookingId.toLowerCase().includes(q) ||
        item.paymentId.toLowerCase().includes(q) ||
        item.orderId.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        item.customerPhone.toLowerCase().includes(q) ||
        item.destination.toLowerCase().includes(q)
      );
    });
  }, [combinedLedger, statusFilter, search]);

  // Sorting
  const sortedLedger = useMemo(() => {
    return [...filteredLedger].sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      if (sortField === "createdAt") {
        valA = new Date(valA || 0).getTime();
        valB = new Date(valB || 0).getTime();
      } else if (sortField === "amount") {
        valA = Number(valA || 0);
        valB = Number(valB || 0);
      }

      if (valA < valB) return sortOrder === "asc" ? -1 : 1;
      if (valA > valB) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
  }, [filteredLedger, sortField, sortOrder]);

  // Aggregate totals
  const totalCollected = combinedLedger
    .filter((p) => p.status === "completed" || p.status === "paid")
    .reduce((sum, p) => sum + p.amount, 0);

  const totalRefunded = combinedLedger
    .filter((p) => p.refundAmount > 0)
    .reduce((sum, p) => sum + p.refundAmount, 0);

  const netSettlement = totalCollected - totalRefunded;

  const handleExportCSV = () => {
    const headers = [
      "Payment ID",
      "Order ID",
      "Booking ID",
      "Customer",
      "Amount",
      "Status",
      "Refund Status",
      "Refund Amount",
      "Date",
    ];

    const rows = sortedLedger.map((p) => [
      `"${p.paymentId}"`,
      `"${p.orderId}"`,
      `"${p.bookingId}"`,
      `"${p.customerName}"`,
      p.amount,
      `"${p.status}"`,
      `"${p.refundStatus}"`,
      p.refundAmount,
      `"${p.createdAt}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `zenera_payments_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold font-display text-slate-900 dark:text-white">
            Payment & Settlement Ledger
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Razorpay gateway transaction records, refunds, and operator settlements
          </p>
        </div>

        <button
          onClick={handleExportCSV}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition-colors shadow-2xs self-start sm:self-auto cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Ledger</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
            Total Collected Advance
          </span>
          <span className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
            {formatINR(totalCollected)}
          </span>
          <span className="text-[10px] text-slate-400 block mt-1">
            From verified payment records
          </span>
        </div>

        <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
            Approved Refunds
          </span>
          <span className="text-2xl font-bold font-mono text-rose-600">
            {formatINR(totalRefunded)}
          </span>
          <span className="text-[10px] text-slate-400 block mt-1">
            Policy deduction deducted
          </span>
        </div>

        <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
            Net Operational Balance
          </span>
          <span className="text-2xl font-bold font-mono text-[#E87B2C]">
            {formatINR(netSettlement)}
          </span>
          <span className="text-[10px] text-slate-400 block mt-1">
            Zero pending chargebacks
          </span>
        </div>
      </div>

      {/* Review Queue Notification Banner if items present */}
      {paymentsReview.length > 0 && statusFilter !== "review" && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 rounded-2xl flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <h4 className="text-xs font-bold text-amber-900 dark:text-amber-200">
                {paymentsReview.length} Conflicting/Captured Payment(s) Require Manual Refund Review
              </h4>
              <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                Payments captured via webhook on non-pending or already-confirmed bookings.
              </p>
            </div>
          </div>
          <button
            onClick={() => setStatusFilter("review")}
            className="px-3 py-1.5 bg-amber-600 text-white text-xs font-bold rounded-xl hover:bg-amber-700 transition cursor-pointer"
          >
            Inspect Queue
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#0F172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-semibold">
          {[
            { id: "all", label: "All Transactions" },
            { id: "completed", label: "Completed / Paid" },
            { id: "pending", label: "Pending" },
            { id: "refunded", label: "Refunded" },
            { id: "review", label: `Review Queue (${paymentsReview.length})` },
            { id: "failed", label: "Failed" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-[#E87B2C] text-white shadow-xs font-bold"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search payment ID, booking..."
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#E87B2C]"
          />
        </div>
      </div>

      {/* Ledger Table */}
      {statusFilter === "review" ? (
        <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="p-4 bg-amber-50/50 dark:bg-amber-950/20 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              Captured Payments Review Queue (/payments_review)
            </h3>
            <p className="text-[11px] text-slate-500">
              Isolated audit ledger for duplicate or post-cancellation payments requiring manual operator review.
            </p>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="py-3 px-4">Captured Payment ID</th>
                <th className="py-3 px-4">Booking Ref</th>
                <th className="py-3 px-4">Existing Payment</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Review Reason</th>
                <th className="py-3 px-4">Status At Capture</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
              {paymentsReview.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-400">
                    No captured payments pending review.
                  </td>
                </tr>
              ) : (
                paymentsReview.map((rev) => (
                  <tr key={rev.id || rev.paymentId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-white">
                      {rev.paymentId || rev.id}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-[#E87B2C]">
                      #{rev.bookingId}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-500">
                      {rev.existingPaymentId || "None"}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-emerald-600">
                      {formatINR(rev.amount || 0)}
                    </td>
                    <td className="py-3.5 px-4 text-rose-600 text-[11px] font-medium">
                      {rev.refundReviewReason || "Captured after booking termination"}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                        {rev.bookingStatusAtCapture || "non-pending"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-3 px-4">Transaction / Gateway ID</th>
                  <th className="py-3 px-4">Booking Ref</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Payment Status</th>
                  <th className="py-3 px-4">Refund Status</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                {sortedLedger.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-12 text-center text-slate-400">
                      No payment records match criteria.
                    </td>
                  </tr>
                ) : (
                  sortedLedger.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => {
                        if (item.rawBooking && onSelectBooking) {
                          onSelectBooking(item.rawBooking);
                        }
                      }}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-4">
                        <span className="font-mono font-bold text-slate-900 dark:text-white block">
                          {item.paymentId}
                        </span>
                        {item.orderId !== "N/A" && (
                          <span className="text-[10px] text-slate-400 font-mono">
                            Order: {item.orderId}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-mono font-semibold text-[#E87B2C]">
                        #{item.bookingId}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                          {item.customerName}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {item.destination}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-white">
                        {formatINR(item.amount)}
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                            item.status === "completed"
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                              : item.status === "failed"
                              ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400"
                              : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400"
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        {item.refundAmount > 0 ? (
                          <span className="font-mono text-rose-600 font-semibold text-[11px]">
                            - {formatINR(item.refundAmount)} ({item.refundStatus})
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[10px]">None</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-slate-400 text-[11px]">
                        {formatDisplayDate(item.createdAt, true)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

