import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronDown } from "lucide-react";

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const FIVE_MIN_MARKS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

/**
 * Interactive Circular Analog Clock Face shared by Mobile Bottom Sheet and Desktop Floating Picker.
 */
function AnalogClockFace({
  mode,
  hour12,
  minute,
  onSelectHour,
  onSelectMinute,
  onCommitHourMode,
  size = 220,
}) {
  const clockRef = useRef(null);
  const isDraggingRef = useRef(false);

  const radius = size / 2;
  const numberRadius = radius - 26;
  const handLength = radius - 30;

  // Angle in degrees where 0° is 12 o'clock (top)
  const activeAngle = mode === "hour" ? (hour12 % 12) * 30 : minute * 6;
  const angleRad = ((activeAngle - 90) * Math.PI) / 180;
  const tipX = radius + Math.cos(angleRad) * handLength;
  const tipY = radius + Math.sin(angleRad) * handLength;

  const updateFromPointer = useCallback(
    (clientX, clientY) => {
      const el = clockRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;

      let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
      if (deg < 0) deg += 360;

      if (mode === "hour") {
        let h = Math.round(deg / 30) % 12;
        if (h === 0) h = 12;
        onSelectHour(h);
      } else {
        const m = Math.round(deg / 6) % 60;
        onSelectMinute(m);
      }
    },
    [mode, onSelectHour, onSelectMinute]
  );

  const handlePointerDown = (e) => {
    e.preventDefault();
    isDraggingRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e) => {
    if (!isDraggingRef.current) return;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (mode === "hour") {
      onCommitHourMode?.();
    }
  };

  const items = mode === "hour" ? HOURS : FIVE_MIN_MARKS;
  const isExactFiveMin = mode === "minute" && minute % 5 === 0;

  return (
    <div
      ref={clockRef}
      role="application"
      aria-label={mode === "hour" ? "Analog clock hour selector" : "Analog clock minute selector"}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        isDraggingRef.current = false;
      }}
      style={{ width: size, height: size, touchAction: "none" }}
      className="relative rounded-full bg-[#FFF4EA] dark:bg-[#0B1626] border border-[#F3DFCC] dark:border-[#243449] select-none cursor-pointer shrink-0 shadow-inner"
    >
      {/* Subtle inner tick ring */}
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="absolute inset-0 pointer-events-none"
        aria-hidden="true"
      >
        {/* Clock Hand Line */}
        <line
          x1={radius}
          y1={radius}
          x2={tipX}
          y2={tipY}
          stroke="#FF6B00"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {/* Center Pivot Dot */}
        <circle cx={radius} cy={radius} r="4.5" fill="#FF6B00" />
        {/* Precise minute tip dot when between 5-min marks */}
        {mode === "minute" && !isExactFiveMin && (
          <circle
            cx={tipX}
            cy={tipY}
            r="6"
            fill="#FF6B00"
            stroke="#FFFFFF"
            strokeWidth="2"
          />
        )}
      </svg>

      {/* Clock Numbers (accessible interactive buttons + supports pointer dragging) */}
      {items.map((val, idx) => {
        const deg = idx * 30;
        const rad = ((deg - 90) * Math.PI) / 180;
        const x = radius + Math.cos(rad) * numberRadius;
        const y = radius + Math.sin(rad) * numberRadius;
        const isSelected = mode === "hour" ? hour12 === val : minute === val;
        const displayLabel = mode === "hour" ? String(val) : String(val).padStart(2, "0");

        return (
          <button
            key={val}
            type="button"
            aria-label={mode === "hour" ? `${val} o'clock` : `${displayLabel} minutes`}
            aria-pressed={isSelected}
            onPointerDown={(e) => {
              e.stopPropagation();
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (mode === "hour") {
                onSelectHour(val);
                onCommitHourMode?.();
              } else {
                onSelectMinute(val);
              }
            }}
            style={{
              left: `${x}px`,
              top: `${y}px`,
              transform: "translate(-50%, -50%)",
            }}
            className={`absolute w-8 h-8 rounded-full flex items-center justify-center text-xs sm:text-[13px] font-bold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B00] ${
              isSelected
                ? "bg-[#FF6B00] text-white shadow-sm"
                : "text-[#101D38] dark:text-slate-200 hover:bg-[#FF6B00]/15 hover:text-[#FF6B00]"
            }`}
          >
            {displayLabel}
          </button>
        );
      })}
    </div>
  );
}

export default function CustomTimePicker({
  id,
  label,
  value = "",
  onChange,
  placeholder = "Select time",
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 768 : false
  );
  const [mode, setMode] = useState("hour");
  const [draftHour12, setDraftHour12] = useState(6);
  const [draftMinute, setDraftMinute] = useState(0);
  const [draftAmpm, setDraftAmpm] = useState("AM");
  const [popupPos, setPopupPos] = useState({ top: 0, left: 0 });

  const triggerRef = useRef(null);
  const popupRef = useRef(null);

  // Track responsive breakpoint (< 768px = mobile bottom sheet, >= 768px = floating popup)
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Parse 24hr "HH:mm" into 12hr parts
  const parseTime = useCallback((tStr) => {
    if (!tStr) return { hour12: 6, minute: 0, ampm: "AM" };
    const [hStr, mStr] = String(tStr).split(":");
    let h = parseInt(hStr || "6", 10);
    if (isNaN(h)) h = 6;
    const ampm = h >= 12 ? "PM" : "AM";
    const hour12 = h % 12 || 12;
    let mNum = parseInt(mStr || "0", 10);
    if (isNaN(mNum)) mNum = 0;
    mNum = Math.max(0, Math.min(59, mNum));
    return { hour12, minute: mNum, ampm };
  }, []);

  // Convert 12hr to 24hr "HH:mm" (properly handles 12 AM -> 00:mm and 12 PM -> 12:mm)
  const to24Hour = useCallback((h12, minNum, period) => {
    let h = h12;
    if (period === "AM" && h === 12) h = 0;
    if (period === "PM" && h < 12) h += 12;
    return `${String(h).padStart(2, "0")}:${String(minNum).padStart(2, "0")}`;
  }, []);

  const formatDisplay = (tStr) => {
    if (!tStr) return "";
    const parsed = parseTime(tStr);
    return `${String(parsed.hour12).padStart(2, "0")}:${String(parsed.minute).padStart(2, "0")} ${parsed.ampm}`;
  };

  // Compute anchored desktop popup position & prevent viewport overflow
  const updatePopupPosition = useCallback(() => {
    if (!triggerRef.current || isMobile) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popupWidth = Math.min(440, window.innerWidth - 24);
    const popupHeight = 356;

    const spaceBelow = window.innerHeight - rect.bottom;
    const openAbove = spaceBelow < popupHeight + 12 && rect.top > popupHeight + 12;

    const top = openAbove
      ? Math.max(12, rect.top - popupHeight - 8)
      : Math.min(window.innerHeight - popupHeight - 12, rect.bottom + 8);

    const maxLeft = window.innerWidth - popupWidth - 12;
    const left = Math.max(12, Math.min(rect.left, maxLeft));

    setPopupPos({ top, left, width: popupWidth });
  }, [isMobile]);

  const handleOpen = () => {
    const parsed = parseTime(value);
    setDraftHour12(parsed.hour12);
    setDraftMinute(parsed.minute);
    setDraftAmpm(parsed.ampm);
    setMode("hour");
    updatePopupPosition();
    setIsOpen(true);
  };

  const handleCancel = useCallback(() => {
    setIsOpen(false);
  }, []);

  const handleConfirm = () => {
    const formatted = to24Hour(draftHour12, draftMinute, draftAmpm);
    onChange?.(formatted);
    setIsOpen(false);
  };

  // Reposition desktop popup on scroll/resize
  useEffect(() => {
    if (!isOpen || isMobile) return;
    updatePopupPosition();
    window.addEventListener("resize", updatePopupPosition);
    window.addEventListener("scroll", updatePopupPosition, true);
    return () => {
      window.removeEventListener("resize", updatePopupPosition);
      window.removeEventListener("scroll", updatePopupPosition, true);
    };
  }, [isOpen, isMobile, updatePopupPosition]);

  // Lock background scrolling when mobile bottom sheet is open
  useEffect(() => {
    if (!isOpen || !isMobile) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen, isMobile]);

  useEffect(() => {
    if (!isOpen) return;
    const trigger = triggerRef.current;
    const frame = requestAnimationFrame(() => {
      popupRef.current?.querySelector("button")?.focus({ preventScroll: true });
    });
    return () => {
      cancelAnimationFrame(frame);
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [isOpen, isMobile]);

  // Close on Escape or outside click (desktop)
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === "Escape") handleCancel();
      if (e.key !== "Tab" || !popupRef.current) return;
      const buttons = popupRef.current.querySelectorAll("button:not([disabled])");
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      const active = document.activeElement;
      if (!popupRef.current.contains(active) || active === (e.shiftKey ? first : last)) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    };
    const handleMouseDown = (e) => {
      if (isMobile) return;
      if (
        popupRef.current &&
        !popupRef.current.contains(e.target) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target)
      ) {
        handleCancel();
      }
    };
    document.addEventListener("keydown", handleKey);
    document.addEventListener("mousedown", handleMouseDown);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("mousedown", handleMouseDown);
    };
  }, [isOpen, isMobile, handleCancel]);

  const instructionText = mode === "hour" ? "Select hour" : "Select minutes";

  // Interactive Time Readout + AM/PM Toggle (shared by both views)
  const renderTimeReadout = (compact = false) => (
    <div className={`flex flex-col ${compact ? "items-start" : "items-center"} gap-3`}>
      {/* Large HH : MM Readout */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setMode("hour")}
          className={`px-3 py-1.5 rounded-xl font-heading font-extrabold ${
            compact ? "text-3xl" : "text-4xl"
          } tabular-nums transition-colors cursor-pointer ${
            mode === "hour"
              ? "bg-[#FFF3E8] dark:bg-[#FF6B00]/20 text-[#FF6B00]"
              : "bg-slate-100 dark:bg-[#1B2735] text-[#101D38] dark:text-white hover:text-[#FF6B00]"
          }`}
        >
          {String(draftHour12).padStart(2, "0")}
        </button>

        <span
          className={`font-extrabold ${
            compact ? "text-2xl" : "text-3xl"
          } text-slate-400 dark:text-slate-500 pb-0.5`}
        >
          :
        </span>

        <button
          type="button"
          onClick={() => setMode("minute")}
          className={`px-3 py-1.5 rounded-xl font-heading font-extrabold ${
            compact ? "text-3xl" : "text-4xl"
          } tabular-nums transition-colors cursor-pointer ${
            mode === "minute"
              ? "bg-[#FFF3E8] dark:bg-[#FF6B00]/20 text-[#FF6B00]"
              : "bg-slate-100 dark:bg-[#1B2735] text-[#101D38] dark:text-white hover:text-[#FF6B00]"
          }`}
        >
          {String(draftMinute).padStart(2, "0")}
        </button>
      </div>

      {/* AM / PM Segmented Toggle */}
      <div className="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-[#1B2735] border border-[#E2E8F0] dark:border-[#344153]">
        {["AM", "PM"].map((period) => {
          const active = draftAmpm === period;
          return (
            <button
              key={period}
              type="button"
              onClick={() => setDraftAmpm(period)}
              className={`px-4 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                active
                  ? "bg-[#FF6B00] text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-[#FF6B00]"
              }`}
            >
              {period}
            </button>
          );
        })}
      </div>

      {/* Instructional Text */}
      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
        <span>{instructionText}</span>
        {mode === "hour" ? (
          <button
            type="button"
            onClick={() => setMode("minute")}
            className="text-[#FF6B00] font-bold hover:underline cursor-pointer"
          >
            Next: Minutes
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setMode("hour")}
            className="text-[#FF6B00] font-bold hover:underline cursor-pointer"
          >
            Edit Hour
          </button>
        )}
      </div>
    </div>
  );

  const portalContent =
    typeof document !== "undefined"
      ? createPortal(
          <AnimatePresence>
            {isOpen &&
              (isMobile ? (
                /* ======================================================
                   MOBILE PRESENTATION (< 768px): BOTTOM SHEET
                   ====================================================== */
                <div className="fixed inset-0 z-[9999] flex items-end justify-center">
                  {/* Dark Backdrop */}
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    onClick={handleCancel}
                    className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
                  />

                  {/* Bottom Sheet */}
                  <motion.div
                    ref={popupRef}
                    role="dialog"
                    aria-modal="true"
                    aria-label="Select Start Time"
                    initial={{ y: "100%" }}
                    animate={{ y: 0 }}
                    exit={{ y: "100%" }}
                    transition={{ type: "spring", damping: 28, stiffness: 320 }}
                    className="relative z-10 w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl bg-white dark:bg-[#0E1A29] border-t border-[#E2E8F0] dark:border-[#344153] px-5 pt-3 pb-6 shadow-2xl"
                  >
                    {/* Drag Indicator */}
                    <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-3" />

                    {/* Header */}
                    <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0] dark:border-[#243449]">
                      <h3 className="font-heading font-extrabold text-base text-[#101D38] dark:text-white">
                        Select Start Time
                      </h3>
                      <button
                        type="button"
                        onClick={handleCancel}
                        aria-label="Close time picker"
                        className="w-8 h-8 rounded-full bg-slate-100 dark:bg-[#1B2735] text-slate-500 dark:text-slate-300 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Time Display + AM/PM */}
                    <div className="py-4 flex justify-center">
                      {renderTimeReadout(false)}
                    </div>

                    {/* Analog Clock Face */}
                    <div className="flex justify-center pb-5">
                      <AnalogClockFace
                        mode={mode}
                        hour12={draftHour12}
                        minute={draftMinute}
                        onSelectHour={setDraftHour12}
                        onSelectMinute={setDraftMinute}
                        onCommitHourMode={() => setMode("minute")}
                        size={238}
                      />
                    </div>

                    {/* Full-width Action Buttons */}
                    <div className="space-y-2.5 pt-1">
                      <button
                        type="button"
                        onClick={handleConfirm}
                        className="w-full py-3 rounded-xl bg-[#FF6B00] hover:bg-[#e55f00] text-white font-heading font-bold text-sm shadow-sm cursor-pointer transition-colors"
                      >
                        Set Time
                      </button>
                      <button
                        type="button"
                        onClick={handleCancel}
                        className="w-full py-3 rounded-xl bg-slate-100 dark:bg-[#1B2735] text-[#101D38] dark:text-slate-200 font-heading font-bold text-sm border border-[#E2E8F0] dark:border-[#344153] cursor-pointer transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </motion.div>
                </div>
              ) : (
                /* ======================================================
                   LAPTOP / DESKTOP PRESENTATION (>= 768px): FLOATING POPUP
                   ====================================================== */
                <motion.div
                  ref={popupRef}
                  role="dialog"
                  aria-modal="true"
                  aria-label="Select Start Time"
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.15, ease: "easeOut" }}
                  style={{
                    position: "fixed",
                    top: `${popupPos.top}px`,
                    left: `${popupPos.left}px`,
                    width: `${popupPos.width || 440}px`,
                  }}
                  className="z-[9999] rounded-2xl bg-white dark:bg-[#0E1A29] border border-[#E2E8F0] dark:border-[#344153] shadow-2xl shadow-slate-900/20 dark:shadow-black/75 p-4 select-none"
                >
                  {/* Header */}
                  <div className="flex items-center justify-between pb-3 mb-3.5 border-b border-[#E2E8F0] dark:border-[#243449]">
                    <h3 className="font-heading font-extrabold text-sm text-[#101D38] dark:text-white">
                      Select Start Time
                    </h3>
                    <button
                      type="button"
                      onClick={handleCancel}
                      aria-label="Close time picker"
                      className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#1B2735] text-slate-500 dark:text-slate-300 hover:text-[#FF6B00] flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Two-Column Body: Left Clock | Right Readout & AM/PM */}
                  <div className="flex items-center gap-5">
                    <AnalogClockFace
                      mode={mode}
                      hour12={draftHour12}
                      minute={draftMinute}
                      onSelectHour={setDraftHour12}
                      onSelectMinute={setDraftMinute}
                      onCommitHourMode={() => setMode("minute")}
                      size={208}
                    />

                    <div className="flex-1 min-w-0">
                      {renderTimeReadout(true)}
                    </div>
                  </div>

                  {/* Bottom Footer: Cancel + Set Time */}
                  <div className="flex items-center justify-end gap-2.5 pt-3.5 mt-3.5 border-t border-[#E2E8F0] dark:border-[#243449]">
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#1B2735] hover:bg-slate-200 dark:hover:bg-[#243449] text-[#101D38] dark:text-slate-200 font-heading font-bold text-xs border border-[#E2E8F0] dark:border-[#344153] cursor-pointer transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirm}
                      className="px-5 py-2 rounded-xl bg-[#FF6B00] hover:bg-[#e55f00] text-white font-heading font-bold text-xs shadow-xs cursor-pointer transition-colors"
                    >
                      Set Time
                    </button>
                  </div>
                </motion.div>
              ))}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <div className="space-y-1.5 relative">
      {label && (
        <label
          htmlFor={id}
          className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block"
        >
          {label}
        </label>
      )}

      {/* Trigger Input Card */}
      <button
        ref={triggerRef}
        type="button"
        id={id}
        onClick={handleOpen}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className={`w-full bg-[#F5F7FA] dark:bg-[#0A1420] border rounded-xl px-4 py-3.5 text-left text-xs sm:text-sm font-medium transition-all duration-150 flex items-center justify-between cursor-pointer select-none relative ${
          isOpen
            ? "border-[#FF6B00] ring-2 ring-[#FF6B00]/20 bg-white dark:bg-[#0E1A29]"
            : "border-slate-200 dark:border-slate-800/80 hover:border-[#FF6B00]/50"
        }`}
      >
        <span className={value ? "text-[#101D38] dark:text-white font-semibold" : "text-slate-400 dark:text-slate-500"}>
          {value ? formatDisplay(value) : placeholder}
        </span>

        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
            isOpen ? "rotate-180 text-[#FF6B00]" : ""
          }`}
        />
      </button>

      {portalContent}
    </div>
  );
}
