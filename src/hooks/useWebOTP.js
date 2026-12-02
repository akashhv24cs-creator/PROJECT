import { useEffect, useRef } from "react";

/**
 * Reusable WebOTP API hook for automatic SMS OTP retrieval on supported browsers (e.g. Android Chrome).
 *
 * Lifecycle & Security:
 * - Only runs in a secure context (HTTPS) when OTPCredential is supported.
 * - Cancels any pending listener via AbortController on unmount, deactivation, or resend.
 * - Never logs, persists, or transmits the OTP code.
 */
export function useWebOTP({ active, sessionKey = 0, onReceiveOtp }) {
  const onReceiveRef = useRef(onReceiveOtp);
  onReceiveRef.current = onReceiveOtp;

  useEffect(() => {
    if (!active) return;
    if (
      typeof window === "undefined" ||
      !window.isSecureContext ||
      !("OTPCredential" in window) ||
      !navigator.credentials ||
      typeof navigator.credentials.get !== "function"
    ) {
      return;
    }

    const abortController = new AbortController();

    navigator.credentials
      .get({
        otp: { transport: ["sms"] },
        signal: abortController.signal,
      })
      .then((credential) => {
        if (abortController.signal.aborted) return;
        const rawCode = credential?.code;
        if (!rawCode) return;

        const cleanDigits = String(rawCode).replace(/\D/g, "").slice(0, 6);
        if (cleanDigits.length === 6 && typeof onReceiveRef.current === "function") {
          onReceiveRef.current(cleanDigits);
        }
      })
      .catch(() => {
        // Silently ignore AbortError, NotAllowedError, or unsupported transport errors;
        // manual OTP entry and native autofill remain fully available.
      });

    return () => {
      abortController.abort();
    };
  }, [active, sessionKey]);
}

export default useWebOTP;
