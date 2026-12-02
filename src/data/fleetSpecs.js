/**
 * Zenera Trips Fleet Specifications Dictionary & Helpers
 * 
 * Provides comprehensive vehicle metadata for discovery, side-by-side comparison,
 * and detailed vehicle summary cards across all fleet models.
 */

export const FLEET_SPECIFICATIONS = {
  Hatchback: {
    id: "Hatchback",
    name: "Hatchback",
    displayName: "Hatchback",
    model: "Maruti Swift / WagonR",
    category: "Hatchback",
    categoryLabel: "Compact Economy",
    seats: "4 Passengers",
    seatsCount: 4,
    seatingDesc: "Up to 4 passengers (4+1 seating)",
    luggage: "1–2 Small Trolley Bags",
    luggageCount: 2,
    luggageDesc: "1 large or 2 compact cabin trolley bags",
    ac: "Air Conditioning",
    acType: "Standard Front-Row AC",
    ratePerKm: 14,
    dailyAllowance: 500,
    minKmPerDay: 300,
    tag: "Budget Friendly",
    features: [
      "Chilled AC",
      "Compact & Nimble for Ghats",
      "Fuel-Efficient Economy",
      "Sanitized Interiors",
    ],
    bestFor: "Solo travelers, couples on a budget, and day trips near Bangalore.",
    description: "Compact economical hatchback for quick outstation commutes and budget-conscious day travel.",
  },
  Sedan: {
    id: "Sedan",
    name: "Sedan",
    displayName: "Sedan",
    model: "Maruti Dzire / Toyota Etios",
    category: "Sedan",
    categoryLabel: "Executive Sedan",
    seats: "4 Passengers",
    seatsCount: 4,
    seatingDesc: "Up to 4 passengers (4+1 seating with dedicated chauffeur)",
    luggage: "2 Medium Suitcases",
    luggageCount: 2,
    luggageDesc: "2 large suitcases or 3 medium bags (~380L dedicated boot)",
    ac: "Chilled Air Conditioning",
    acType: "Front & Rear Vented AC",
    ratePerKm: 17,
    dailyAllowance: 500,
    minKmPerDay: 300,
    tag: "Best Value",
    features: [
      "Chilled Dual-Vent AC",
      "Sanitized Leatherette Cabin",
      "FastTag Auto-Toll",
      "Bluetooth / Aux Audio",
      "Generous Legroom",
      "Dedicated Outstation Chauffeur",
    ],
    bestFor: "Couples, small families, and business travelers looking for comfort & value.",
    description: "Comfortable Dzire or Etios with dedicated highway chauffeur. Perfect for weekend getaways and scenic highway road trips.",
  },
  Ertiga: {
    id: "Ertiga",
    name: "Ertiga",
    displayName: "Ertiga",
    model: "Maruti Suzuki Ertiga",
    category: "MUV",
    categoryLabel: "Compact MUV",
    seats: "6–7 Passengers",
    seatsCount: 6,
    seatingDesc: "Up to 6 passengers (6+1 seating with flexible third row)",
    luggage: "3 Medium Bags",
    luggageCount: 3,
    luggageDesc: "2–3 medium bags with all rows up; expands to 4+ bags with folded split",
    ac: "Roof-Mounted 2nd & 3rd Row AC Vents",
    acType: "Multi-Zone Blower AC",
    ratePerKm: 18,
    dailyAllowance: 500,
    minKmPerDay: 300,
    tag: "Family Favorite",
    features: [
      "Roof AC for All Rows",
      "Flexible Fold-Flat 3rd Row",
      "Fuel-Efficient Cruising",
      "USB Phone Fast-Charging",
      "Cup Holders & Armrests",
      "Sanitized Interiors",
    ],
    bestFor: "Family trips of 4–6 passengers who want an economical, spacious vehicle.",
    description: "Spacious and economical multi-utility vehicle designed for family weekend road trips and leisure outstation routes.",
  },
  "Innova Crysta": {
    id: "Innova Crysta",
    name: "Innova Crysta",
    displayName: "Innova Crysta",
    model: "Toyota Innova Crysta 2.4 VX/ZX",
    category: "SUV",
    categoryLabel: "Executive Luxury MUV",
    seats: "7 Passengers",
    seatsCount: 7,
    seatingDesc: "Up to 7 passengers (executive captain chairs or 7+1 bench)",
    luggage: "4 Large Suitcases + Handbags",
    luggageCount: 4,
    luggageDesc: "4 large suitcases + hand luggage in dedicated rear boot",
    ac: "Automatic Climate Control & Dual-Zone AC",
    acType: "Individual Row AC Vents with Climate Control",
    ratePerKm: 19,
    dailyAllowance: 500,
    minKmPerDay: 300,
    tag: "Premium",
    features: [
      "Plush Executive Captain Seats",
      "Dual-Zone Digital Climate Control",
      "Superior Hill-Climb Ghat Stability",
      "Ultra-Plush Highway Suspension",
      "Spacious Rear Luggage Boot",
      "FastTag & GPS Tracked",
      "Rear Power Sockets",
    ],
    bestFor: "Western Ghats, hill stations (Coorg, Ooty, Wayanad), executive road travel, and group comfort.",
    description: "The undisputed king of Indian outstation journeys. Superior suspension, quiet insulated cabin, and executive captain seating.",
  },
  TT: {
    id: "TT",
    name: "Tempo Traveller",
    displayName: "Tempo Traveller",
    model: "Force Tempo Traveller 3350/4020",
    category: "Tempo",
    categoryLabel: "Luxury Tempo Traveller",
    seats: "12–16 Passengers",
    seatsCount: 14,
    seatingDesc: "12 to 16 passengers with 1x1 or 2x1 pushback aisle seating",
    luggage: "12+ Large Suitcases",
    luggageCount: 12,
    luggageDesc: "Dedicated rear luggage boot + top carrier rack (8–12+ large suitcases)",
    ac: "High-Capacity Dual Air Conditioning",
    acType: "Ducted Overhead AC Louvers for Every Seat",
    ratePerKm: 27,
    dailyAllowance: 500,
    minKmPerDay: 300,
    tag: "Most Popular for Groups",
    features: [
      "Individual Pushback Reclining Seats",
      "High Roof Walk-In Cabin",
      "Overhead AC Louvers & Reading Lights",
      "Dedicated Rear Luggage Trunk + Carrier",
      "Music System & Mic for Guides",
      "Mobile Charging Sockets",
    ],
    bestFor: "Large group holidays, corporate offsites, wedding parties, and extended family reunions.",
    description: "The ultimate road trip vehicle for large groups. Individual pushback seats, full walk-in headroom, and immense luggage space.",
  },
  "Mini Bus": {
    id: "Mini Bus",
    name: "Mini Bus",
    displayName: "Mini Bus",
    model: "Eicher / Tata 25–35 Seater Coach",
    category: "Bus",
    categoryLabel: "Executive Mini Coach",
    seats: "20–35 Passengers",
    seatsCount: 25,
    seatingDesc: "20 to 35 passengers in high-back reclining coach seats",
    luggage: "20+ Suitcases",
    luggageCount: 20,
    luggageDesc: "Dedicated lower luggage compartments and overhead parcel racks",
    ac: "Roof-Mounted Heavy-Duty Coach AC",
    acType: "Full Coach Climate-Controlled AC",
    ratePerKm: 29,
    dailyAllowance: 500,
    minKmPerDay: 300,
    tag: "Group Tour",
    features: [
      "High-Back Reclining Coach Seats",
      "Wide Central Carpeted Aisle",
      "Overhead Luggage Racks",
      "Public Address & Audio System",
      "Full Commercial Route Permits",
    ],
    bestFor: "Corporate retreats, academic excursions, pilgrimage groups, and sports teams.",
    description: "Comfortable air-conditioned mini bus with reclining coach seats, wide center aisle, and professional highway drivers.",
  },
  Bus: {
    id: "Bus",
    name: "Bus",
    displayName: "Bus",
    model: "Volvo / BharatBenz Luxury Air-Suspension Bus",
    category: "Bus",
    categoryLabel: "Air-Suspended Luxury Bus",
    seats: "40+ Passengers",
    seatsCount: 45,
    seatingDesc: "40 to 50+ passengers with luxury semi-sleeper reclining seats",
    luggage: "40+ Luggage Bags",
    luggageCount: 40,
    luggageDesc: "Cavernous under-chassis belly cargo compartments (40+ bags)",
    ac: "Industrial High-CFM Bus Climate System",
    acType: "Individual Passenger AC Vents with Air Suspension",
    ratePerKm: 33,
    dailyAllowance: 500,
    minKmPerDay: 300,
    tag: "Maximum Capacity",
    features: [
      "Pneumatic Air Suspension for Smooth Ride",
      "Semi-Sleeper Reclining Plush Seats",
      "Immense Under-Belly Luggage Space",
      "Dual LED TVs & Premium Sound",
      "Curtains & Individual Reading Lamps",
    ],
    bestFor: "Massive tour groups, conferences, multi-day pilgrimages, and destination weddings.",
    description: "Full-size luxury air-suspended coach providing supreme ride comfort, silent cruising, and unmatched luggage capacity.",
  },
};

/**
 * Normalizes any vehicle identifier or object into full specifications.
 * Merges dynamic Firestore rate info if available.
 * 
 * @param {string|object} vehicleOrId
 * @param {Array} dynamicFleets
 * @returns {object} Full specifications
 */
export function getVehicleFullSpecs(vehicleOrId, dynamicFleets = []) {
  if (!vehicleOrId) {
    return FLEET_SPECIFICATIONS["Innova Crysta"];
  }

  const rawKey = typeof vehicleOrId === "string" ? vehicleOrId : vehicleOrId.id || vehicleOrId.name || vehicleOrId.vehicleType || "";
  const cleanKey = String(rawKey).trim();
  const lowerKey = cleanKey.toLowerCase();

  // 1. Direct match in dictionary
  let matchedKey = Object.keys(FLEET_SPECIFICATIONS).find(
    (k) => k.toLowerCase() === lowerKey || lowerKey.includes(k.toLowerCase()) || k.toLowerCase().includes(lowerKey)
  );

  if (!matchedKey) {
    // Fallback aliases - map all variations cleanly to the 7 canonical vehicles
    if (lowerKey.includes("crysta") || lowerKey.includes("innova") || lowerKey.includes("toyota") || lowerKey.includes("suv")) matchedKey = "Innova Crysta";
    else if (lowerKey.includes("ertiga")) matchedKey = "Ertiga";
    else if (lowerKey.includes("sedan") || lowerKey.includes("dzire") || lowerKey.includes("etios") || lowerKey.includes("honda") || lowerKey.includes("city")) matchedKey = "Sedan";
    else if (lowerKey.includes("tempo") || lowerKey.includes("tt") || lowerKey.includes("traveller") || lowerKey.includes("force")) matchedKey = "TT";
    else if (lowerKey.includes("mini") || lowerKey.includes("minibus")) matchedKey = "Mini Bus";
    else if (lowerKey.includes("bus") || lowerKey.includes("coach")) matchedKey = "Bus";
    else if (lowerKey.includes("hatchback") || lowerKey.includes("swift") || lowerKey.includes("wagonr")) matchedKey = "Hatchback";
    else matchedKey = "Innova Crysta";
  }

  const baseSpecs = FLEET_SPECIFICATIONS[matchedKey] || FLEET_SPECIFICATIONS["Innova Crysta"];

  // 2. Overlay live dynamic pricing if available
  let dynamicMatch = null;
  if (Array.isArray(dynamicFleets) && dynamicFleets.length > 0) {
    dynamicMatch = dynamicFleets.find(
      (f) =>
        f.id?.toLowerCase() === lowerKey ||
        f.name?.toLowerCase() === lowerKey ||
        f.id?.toLowerCase() === baseSpecs.id.toLowerCase() ||
        f.name?.toLowerCase() === baseSpecs.id.toLowerCase()
    );
  }

  const dynamicObj = typeof vehicleOrId === "object" ? vehicleOrId : {};

  return {
    ...baseSpecs,
    pricePerKm: dynamicMatch?.pricePerKm || dynamicObj.pricePerKm || dynamicMatch?.backendRatePerKm || dynamicObj.backendRatePerKm || baseSpecs.ratePerKm,
    backendRatePerKm: dynamicMatch?.backendRatePerKm || dynamicObj.backendRatePerKm || dynamicMatch?.pricePerKm || dynamicObj.pricePerKm || baseSpecs.ratePerKm,
    dailyAllowance: dynamicMatch?.dailyAllowance || dynamicObj.dailyAllowance || baseSpecs.dailyAllowance,
    minKmPerDay: dynamicMatch?.minKmPerDay || dynamicObj.minKmPerDay || baseSpecs.minKmPerDay,
    tag: dynamicMatch?.tag || dynamicObj.tag || baseSpecs.tag,
    available: dynamicMatch?.available !== false,
  };
}
