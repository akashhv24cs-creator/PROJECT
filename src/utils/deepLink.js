import { APP_DOWNLOAD_CONFIG } from "../config/appDownload";

const SUPPORTED_ROUTE_PREFIXES = [
  "/",
  "/home",
  "/trip-entry",
  "/entry",
  "/destinations",
  "/destination",
  "/packages",
  "/tour-packages",
  "/package",
  "/fleet",
  "/fleets",
  "/book",
  "/book-trip",
  "/bookings",
  "/booking",
  "/profile",
  "/notifications",
];

const EXCLUDED_ROUTE_PREFIXES = [
  "/admin",
  "/zenera-control-7x9p",
  "/api",
  "/login",
  "/firebase-test",
  "/offline",
  "/error",
  "/checkout",
  "/booking-confirmation",
  "/cancellation-refund",
];

/**
 * Detect device platform, standalone PWA status, and in-app browser context.
 */
export function detectPlatform() {
  if (typeof window === "undefined") {
    return {
      isMobile: false,
      isAndroid: false,
      isIOS: false,
      isStandalone: false,
      isInAppBrowser: false,
    };
  }

  const ua = (
    navigator.userAgent ||
    navigator.vendor ||
    window.opera ||
    ""
  ).toLowerCase();

  const isAndroid = /android/.test(ua);
  const isIOS = /iphone|ipad|ipod/.test(ua);
  const isMobile = isAndroid || isIOS || /mobile/.test(ua);

  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    Boolean(window.navigator.standalone) ||
    document.referrer.includes("android-app://");

  const isInAppBrowser =
    /fban|fbav|instagram|whatsapp|line|micromessenger|wv\)/.test(ua);

  return {
    isMobile,
    isAndroid,
    isIOS,
    isStandalone,
    isInAppBrowser,
  };
}

/**
 * Check whether the current website route has a corresponding in-app screen.
 * Unsupported routes (e.g. /admin, /login, /checkout) stay on the website.
 */
export function isSupportedAppRoute(pathname = "/") {
  const normalized = (pathname || "/").toLowerCase();

  if (
    EXCLUDED_ROUTE_PREFIXES.some(
      (prefix) =>
        normalized === prefix || normalized.startsWith(`${prefix}/`)
    )
  ) {
    return false;
  }

  if (normalized === "/") {
    return true;
  }

  return SUPPORTED_ROUTE_PREFIXES.some(
    (prefix) =>
      prefix !== "/" &&
      (normalized === prefix || normalized.startsWith(`${prefix}/`))
  );
}

/**
 * Build the canonical HTTPS deep-link URL preserving path, query, and hash.
 */
export function buildUniversalDeepLink(
  pathname = window.location.pathname,
  search = window.location.search,
  hash = window.location.hash
) {
  const baseOrigin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : APP_DOWNLOAD_CONFIG.webOrigin;

  const cleanPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${baseOrigin}${cleanPath}${search || ""}${hash || ""}`;
}

/**
 * Build an Android intent:// URI for App Links handoff with a safe browser fallback URL.
 */
export function buildAndroidIntentUrl({
  pathname = window.location.pathname,
  search = window.location.search,
  hash = window.location.hash,
  fallbackUrl,
} = {}) {
  const host =
    typeof window !== "undefined" && window.location?.host
      ? window.location.host
      : new URL(APP_DOWNLOAD_CONFIG.webOrigin).host;

  const cleanPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const pathAndQuery = `${cleanPath}${search || ""}${hash || ""}`;
  const safeFallback = encodeURIComponent(
    fallbackUrl || buildUniversalDeepLink(pathname, search, hash)
  );

  return `intent://${host}${pathAndQuery}#Intent;scheme=https;package=${APP_DOWNLOAD_CONFIG.androidPackageName};S.browser_fallback_url=${safeFallback};end`;
}

/**
 * Build a custom-scheme URI (e.g. zeneratrips://home) for explicit user-triggered fallback.
 */
export function buildCustomSchemeUrl(
  pathname = window.location.pathname,
  search = window.location.search,
  hash = window.location.hash
) {
  const cleanPath = (pathname || "/").replace(/^\/+/, "") || "home";
  return `${APP_DOWNLOAD_CONFIG.customScheme}://${cleanPath}${search || ""}${hash || ""}`;
}

/**
 * Check if the native Zenera Trips app is installed using W3C getInstalledRelatedApps().
 * Supported on Android Chrome when manifest.related_applications + assetlinks.json are configured.
 */
export async function checkInstalledNativeApp() {
  if (
    typeof navigator === "undefined" ||
    typeof navigator.getInstalledRelatedApps !== "function"
  ) {
    return false;
  }

  try {
    const relatedApps = await navigator.getInstalledRelatedApps();
    if (!Array.isArray(relatedApps) || relatedApps.length === 0) {
      return false;
    }

    return relatedApps.some(
      (app) =>
        app.id === APP_DOWNLOAD_CONFIG.androidPackageName ||
        app.platform === "play"
    );
  } catch {
    return false;
  }
}

/**
 * Session guard to ensure automatic app-open handoff is attempted at most once per session.
 */
export function hasAttemptedDeepLinkThisSession() {
  try {
    return Boolean(
      sessionStorage.getItem(APP_DOWNLOAD_CONFIG.deepLinkAttemptedKey)
    );
  } catch {
    return false;
  }
}

export function markDeepLinkAttemptedThisSession() {
  try {
    sessionStorage.setItem(APP_DOWNLOAD_CONFIG.deepLinkAttemptedKey, "true");
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Attempt to open the installed Zenera Trips app at the matching route.
 * Never creates redirect loops and always preserves website access if blocked or uninstalled.
 */
export function openRouteInApp({
  pathname = window.location.pathname,
  search = window.location.search,
  hash = window.location.hash,
  onFallback,
} = {}) {
  if (typeof window === "undefined") return;

  const { isAndroid, isIOS } = detectPlatform();
  const webFallbackUrl = buildUniversalDeepLink(pathname, search, hash);

  markDeepLinkAttemptedThisSession();

  if (isAndroid) {
    const intentUrl = buildAndroidIntentUrl({
      pathname,
      search,
      hash,
      fallbackUrl: webFallbackUrl,
    });
    window.location.href = intentUrl;
    return;
  }

  if (isIOS) {
    // Attempt custom scheme on explicit user action; if app doesn't open within 1200ms, run fallback
    const schemeUrl = buildCustomSchemeUrl(pathname, search, hash);
    let didHide = false;

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        didHide = true;
      }
    };

    document.addEventListener("visibilitychange", handleVisibility, {
      once: true,
    });
    window.addEventListener("pagehide", handleVisibility, { once: true });

    window.location.href = schemeUrl;

    window.setTimeout(() => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handleVisibility);
      if (!didHide && typeof onFallback === "function") {
        onFallback();
      }
    }, 1200);
    return;
  }

  if (typeof onFallback === "function") {
    onFallback();
  }
}
