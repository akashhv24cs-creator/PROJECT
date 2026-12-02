import { resolveBookingFinancials, formatINR } from "../../utils/bookingFinancials";

export default function CancellationChargeBreakdown({
  booking,
  payments = [],
  paymentsError = null,
}) {
  if (!booking) return null;

  const financials = resolveBookingFinancials(booking, payments, paymentsError);
  const totalTripFare = financials.totalFare;
  const totalAmountPaid = financials.amountPaid;
  const refundAmount = financials.refund?.amount ?? null;
  const cancellationCharges = financials.refund?.deductionAmount ?? null;

  return (
    <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#1E2E42] bg-white dark:bg-[#0E1A29] p-6 sm:p-7 shadow-sm space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0] dark:border-[#1E2E42]">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-orange block">
            Financial Ledger
          </span>
          <h3 className="font-extrabold text-base sm:text-lg text-charcoal dark:text-white">
            Cancellation Charge Breakdown
          </h3>
        </div>

        <span className="text-[10px] uppercase font-bold text-slate-400">
          INR (₹)
        </span>
      </div>

      {/* Itemized Grid */}
      <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center justify-between p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#152436] border border-[#E2E8F0] dark:border-[#1E2E42]">
          <span>Total Booking Fare</span>
          <span className="font-mono font-medium">{formatINR(totalTripFare)}</span>
        </div>

        <div className="flex items-center justify-between p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#152436] border border-[#E2E8F0] dark:border-[#1E2E42]">
          <span>Advance Deposit Paid Online</span>
          <span className="font-mono font-bold text-charcoal dark:text-white">
            {financials.paymentUnavailable ? "Unavailable (Restricted)" : formatINR(totalAmountPaid)}
          </span>
        </div>

        <div className="flex items-center justify-between p-3 rounded-xl bg-[#F5F7FA] dark:bg-[#152436] border border-[#E2E8F0] dark:border-[#1E2E42]">
          <span>Cancellation Charges / Deductions</span>
          <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
            {cancellationCharges === null
              ? "Unavailable"
              : cancellationCharges > 0
                ? `- ${formatINR(cancellationCharges)}`
                : "₹0 (Zero Fee)"}
          </span>
        </div>

        {/* Net Refundable Total Row */}
        <div className="flex items-center justify-between p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-bold">
          <div className="space-y-0.5">
            <span className="text-sm font-extrabold block">Net Refundable Amount</span>
            <span className="text-[10px] opacity-80">Credited to original source payment method</span>
          </div>
          <span className="font-mono font-extrabold text-xl sm:text-2xl text-emerald-600 dark:text-emerald-400">
            {refundAmount !== null ? formatINR(refundAmount) : "Unavailable"}
          </span>
        </div>
      </div>

      {/* Policy Disclaimer Note */}
      <p className="text-[11px] text-slate-400 leading-relaxed italic">
        * Cancellation charges and refunds are calculated strictly in accordance with Zenera Trips standard travel terms and backend transaction records.
      </p>
    </div>
  );
}
