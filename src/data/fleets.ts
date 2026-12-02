/**
 * Authoritative Fleet Module
 * Powered by Firestore `pricing_rules` single source of truth.
 */
export * from "../services/fleet.service";
import { fetchFleetPricing, resolveVehicle as dynamicResolveVehicle, calculateAuthoritativeFare as dynamicCalculateAuthoritativeFare, type FleetVehicle } from "../services/fleet.service";

/**
 * Fallback baseline fleet for SSR / immediate initialization before async network resolution.
 * Actual prices and metadata are dynamically populated from Firestore `pricing_rules` at runtime.
 */
export const FLEET_VEHICLES: FleetVehicle[] = [
  { id: "Hatchback", name: "Hatchback", vehicleType: "Hatchback", pricePerKm: 14, backendRatePerKm: 14, dailyAllowance: 500, minKmPerDay: 300, baseRate: 4200, seats: "4 seats", category: "hatchback", available: true, tag: "Budget Friendly" },
  { id: "Sedan", name: "Sedan", vehicleType: "Sedan", pricePerKm: 17, backendRatePerKm: 17, dailyAllowance: 500, minKmPerDay: 300, baseRate: 5100, seats: "4 seats", category: "sedan", available: true, tag: "Best Value" },
  { id: "Ertiga", name: "Ertiga", vehicleType: "Ertiga", pricePerKm: 18, backendRatePerKm: 18, dailyAllowance: 500, minKmPerDay: 300, baseRate: 5400, seats: "6–7 seats", category: "suv", available: true, tag: "Family Favorite" },
  { id: "Innova Crysta", name: "Innova Crysta", vehicleType: "Innova Crysta", pricePerKm: 19, backendRatePerKm: 19, dailyAllowance: 500, minKmPerDay: 300, baseRate: 5700, seats: "7 seats", category: "suv", available: true, tag: "Premium" },
  { id: "TT", name: "Tempo Traveller", vehicleType: "TT", pricePerKm: 27, backendRatePerKm: 27, dailyAllowance: 500, minKmPerDay: 300, baseRate: 8100, seats: "12–16 seats", category: "tempo", available: true, tag: "Most Popular" },
  { id: "Mini Bus", name: "Mini Bus", vehicleType: "Mini Bus", pricePerKm: 29, backendRatePerKm: 29, dailyAllowance: 500, minKmPerDay: 300, baseRate: 8700, seats: "20–35 seats", category: "bus", available: true, tag: "Group Tour" },
  { id: "Bus", name: "Bus", vehicleType: "Bus", pricePerKm: 33, backendRatePerKm: 33, dailyAllowance: 500, minKmPerDay: 300, baseRate: 9900, seats: "40+ seats", category: "bus", available: true, tag: "Large Coach" },
];

export const resolveVehicle = dynamicResolveVehicle;
export const calculateAuthoritativeFare = dynamicCalculateAuthoritativeFare;
