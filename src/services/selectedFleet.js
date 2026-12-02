/**
 * Selected Fleet State Management Service
 * 
 * Manages the persistence of user-selected fleet vehicle across
 * the Homepage Instant Booking section and the Our Fleet page (/fleets).
 * 
 * Uses `sessionStorage` for session-scoped persistence across refreshes & navigation,
 * with fallbacks and live CustomEvent synchronization.
 */

export const ZENERA_SELECTED_FLEET_KEY = "zenera_selected_fleet";
export const ZENERA_FLEET_EVENT = "zenera:selected_fleet_changed";

/**
 * Retrieve the currently selected fleet vehicle, or null if none selected.
 * @returns {object|null}
 */
export function getSelectedFleet() {
  try {
    const raw = sessionStorage.getItem(ZENERA_SELECTED_FLEET_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && (parsed.id || parsed.name || parsed.vehicleType)) {
      return parsed;
    }
    return null;
  } catch (err) {
    console.warn("Error reading selected fleet from sessionStorage:", err);
    return null;
  }
}

/**
 * Store a selected fleet vehicle into application state & sessionStorage.
 * @param {object} vehicle - Fleet vehicle object (must contain id or name)
 */
export function setSelectedFleet(vehicle) {
  if (!vehicle) {
    clearSelectedFleet();
    return;
  }

  try {
    const payload = {
      id: vehicle.id || vehicle.name,
      name: vehicle.name || vehicle.id,
      vehicleType: vehicle.vehicleType || vehicle.category || vehicle.name,
      category: vehicle.category || vehicle.vehicleType || "sedan",
      pricePerKm: vehicle.pricePerKm || vehicle.backendRatePerKm || 17,
      backendRatePerKm: vehicle.backendRatePerKm || vehicle.pricePerKm || 17,
      dailyAllowance: vehicle.dailyAllowance || 500,
      minKmPerDay: vehicle.minKmPerDay || 300,
      seats: vehicle.seats || "4 seats",
      tag: vehicle.tag || null,
      selectedAt: Date.now(),
      fromHomeBooking: true,
    };

    sessionStorage.setItem(ZENERA_SELECTED_FLEET_KEY, JSON.stringify(payload));

    // Also update zenera_guest_booking_draft if present to avoid desync
    try {
      const draftRaw = sessionStorage.getItem("zenera_guest_booking_draft") || localStorage.getItem("zenera_guest_booking_draft");
      if (draftRaw) {
        const draft = JSON.parse(draftRaw);
        draft.selectedVehicleId = payload.id;
        draft.vehicleId = payload.id;
        draft.vehicleType = payload.name;
        draft.vehicle = payload;
        sessionStorage.setItem("zenera_guest_booking_draft", JSON.stringify(draft));
        localStorage.setItem("zenera_guest_booking_draft", JSON.stringify(draft));
      }
    } catch (_) {}

    // Dispatch event for reactive listeners
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(ZENERA_FLEET_EVENT, { detail: payload }));
    }
    return payload;
  } catch (err) {
    console.error("Error saving selected fleet to sessionStorage:", err);
    return null;
  }
}

/**
 * Clear the selected fleet from storage.
 */
export function clearSelectedFleet() {
  try {
    sessionStorage.removeItem(ZENERA_SELECTED_FLEET_KEY);
    localStorage.removeItem(ZENERA_SELECTED_FLEET_KEY);

    // Also remove vehicle selection lock from guest booking draft if present
    try {
      const draftRaw = sessionStorage.getItem("zenera_guest_booking_draft") || localStorage.getItem("zenera_guest_booking_draft");
      if (draftRaw) {
        const draft = JSON.parse(draftRaw);
        delete draft.hasHomepageSelectedFleet;
        sessionStorage.setItem("zenera_guest_booking_draft", JSON.stringify(draft));
      }
    } catch (_) {}

    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(ZENERA_FLEET_EVENT, { detail: null }));
    }
  } catch (err) {
    console.warn("Error clearing selected fleet:", err);
  }
}

/**
 * Check if a fleet is currently selected.
 * @returns {boolean}
 */
export function hasSelectedFleet() {
  return Boolean(getSelectedFleet());
}
