import { resolveBookingFinancials, formatINR } from "../../utils/bookingFinancials";

export default function RefundSummaryCard({
  booking,
  payments = [],
  paymentsError = null,
}) {
  if (!booking) return null;

  const financials = resolveBookingFinancials(booking, payments, paymentsError);
  const totalPaid = financials.amountPaid;
  const refundAmount = financials.refund?.amount ?? null;
  const cancellationCharges = financials.refund?.deductionAmount ?? null;
  const statusBadgeLabel = financials.refund?.statusLabel || "PROCESSING";

  let statusBadgeClass = "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20";
  if (statusBadgeLabel === "COMPLETED") {
    statusBadgeClass = "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20";
  } else if (statusBadgeLabel === "NOT APPLICABLE") {
    statusBadgeClass = "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20";
  } else if (statusBadgeLabel === "IN REVIEW") {
    statusBadgeClass = "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20";
  }

  return (
    <div className="rounded-3xl border border-emerald-500/30 bg-emerald-500/[0.03] dark:bg-emerald-500/[0.05] p-6 sm:p-7 shadow-sm space-y-5">
      {/* Card Header */}
      <div className="flex items-center justify-between pb-3 border-b border-emerald-500/20">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-600 dark:text-emerald-400 block">
            Settlement Summary
          </span>
          <h3 className="font-extrabold text-base sm:text-lg text-charcoal dark:text-white">
            Refund Summary
          </h3>
        </div>

        <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-wider ${statusBadgeClass}`}>
          {statusBadgeLabel}
        </span>
      </div>

      {/* Main Highlighted Refundable Amount */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#0E1A29] border border-emerald-500/30 space-y-1 text-center shadow-xs">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
          Net Refundable Amount
        </span>
        <p className="font-mono font-extrabold text-3xl sm:text-4xl text-emerald-600 dark:text-emerald-400">
          {refundAmount !== null ? formatINR(refundAmount) : "Unavailable"}
        </p>
        <span className="text-[11px] text-slate-400 block">
          {refundAmount === null
            ? "Refund calculation pending payment verification"
            : refundAmount > 0
              ? "Reversed to your source payment method"
              : "No refund due under applicable deduction bracket"}
        </span>
      </div>

      {/* Ledger Details */}
      <div className="space-y-2.5 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-[#0E1A29] border border-[#E2E8F0] dark:border-[#1E2E42]">
          <span>Total Collected Online</span>
          <span className="font-mono font-bold text-charcoal dark:text-white">
            {financials.paymentUnavailable ? "Unavailable" : formatINR(totalPaid)}
          </span>
        </div>

        <div className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-[#0E1A29] border border-[#E2E8F0] dark:border-[#1E2E42]">
          <span>Cancellation Deduction</span>
          <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
            {cancellationCharges === null
              ? "Unavailable"
              : cancellationCharges > 0
                ? `- ${formatINR(cancellationCharges)}`
                : "₹0 (Zero Fee)"}
          </span>
        </div>
      </div>
    </div>
  );
}
