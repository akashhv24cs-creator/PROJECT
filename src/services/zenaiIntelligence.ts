/**
 * ZENAI Conversational Intelligence & Intent Recognition Engine
 * 
 * Provides:
 * 1. Robust intent detection covering 14 travel intents.
 * 2. Multi-turn dialogue context extraction (origin, destination, passengers, luggage, preferences).
 * 3. Authoritative fleet comparison & recommendation based on actual Zenera fleet data.
 * 4. Master system instructions for Gemini Generative AI models.
 * 5. Deterministic, contextual response generation fallback when AI API key or network is offline.
 */

import { BASELINE_FLEET_VEHICLES, FleetVehicle } from "./fleet.service";

export type ZenAIIntent =
  | "VEHICLE_COMPARISON"
  | "FLEET_RECOMMENDATION"
  | "LUGGAGE_CAPACITY"
  | "PASSENGER_CAPACITY"
  | "PRICING_FARE"
  | "COMFORT_FEATURES"
  | "OUTSTATION_TRIP_PLANNING"
  | "BOOKING_ASSISTANCE"
  | "BOOKING_MODIFICATION"
  | "BOOKING_CANCELLATION"
  | "BOOKING_STATUS"
  | "DRIVER_TRACKING"
  | "CUSTOMER_SUPPORT"
  | "WEBSITE_IDENTITY"
  | "GENERAL_TRAVEL";

export interface TravelContext {
  origin: string | null;
  destination: string | null;
  passengers: number | null;
  luggage: number | null;
  luggageSize?: "small" | "medium" | "large";
  budgetFocused: boolean;
  comfortFocused: boolean;
  mentionedVehicles: string[];
}

export interface ChatTurn {
  role: string;
  content: string;
}

/**
 * Authoritative Fleet Specifications used by ZENAI.
 * Reflects single source of truth from Zenera fleet database.
 */
export const ZENERA_FLEET_SPECS = [
  {
    id: "Sedan",
    name: "Prime Sedan (Dzire / Etios)",
    type: "Sedan",
    ratePerKm: 17,
    dailyAllowance: 500,
    minKmPerDay: 300,
    maxPassengers: 4,
    passengerDesc: "Up to 4 passengers (4+1 seats)",
    luggageBags: 2,
    luggageDesc: "2 medium suitcases / bags (~380L boot)",
    comfortLevel: "Comfortable",
    features: "AC, commercial insurance, clean interiors, smooth highway cruising, music system",
    bestFor: "Couples, solo travelers, small families (1–4 people) on a budget",
    tag: "Best Value",
  },
  {
    id: "Ertiga",
    name: "Prime SUV / MUV (Maruti Ertiga)",
    type: "Ertiga",
    ratePerKm: 18,
    dailyAllowance: 500,
    minKmPerDay: 300,
    maxPassengers: 6,
    passengerDesc: "Up to 6 passengers (6+1 seats)",
    luggageBags: 3,
    luggageDesc: "2–3 medium bags with all 3 rows up; 4 bags if 3rd row folded",
    comfortLevel: "Family Comfort",
    features: "AC, flexible 3rd-row seating, fuel efficient, comfortable for city and highway",
    bestFor: "Family trips of 4–6 passengers who want an economical SUV option",
    tag: "Family Favorite",
  },
  {
    id: "Innova Crysta",
    name: "Luxury SUV (Toyota Innova Crysta)",
    type: "Innova Crysta",
    ratePerKm: 19,
    dailyAllowance: 500,
    minKmPerDay: 300,
    maxPassengers: 7,
    passengerDesc: "Up to 6–7 passengers (7+1 seats)",
    luggageBags: 4,
    luggageDesc: "4 large suitcases + hand luggage in dedicated rear boot",
    comfortLevel: "Supreme Executive Comfort",
    features: "Plush executive captain seats, dual-zone AC, superior highway suspension, powerful hill-climb engine",
    bestFor: "Ghat roads (Coorg, Ooty, Wayanad), family trips with 4–7 passengers, and travelers carrying 4+ large bags",
    tag: "Premium",
  },
  {
    id: "SUV",
    name: "Rugged SUV (Scorpio / Safari / Creta)",
    type: "SUV",
    ratePerKm: 20,
    dailyAllowance: 500,
    minKmPerDay: 300,
    maxPassengers: 7,
    passengerDesc: "Up to 6–7 passengers",
    luggageBags: 4,
    luggageDesc: "3–4 bags in boot",
    comfortLevel: "High Clearance & Terrain",
    features: "High ground clearance, Western Ghats capable, rugged suspension",
    bestFor: "Offbeat trails, plantations, and hilly terrain",
    tag: "High Clearance",
  },
  {
    id: "Toyota",
    name: "Toyota Premium Utility",
    type: "Toyota",
    ratePerKm: 21,
    dailyAllowance: 500,
    minKmPerDay: 300,
    maxPassengers: 7,
    passengerDesc: "Up to 7 passengers",
    luggageBags: 4,
    luggageDesc: "3–4 bags",
    comfortLevel: "High Reliability",
    features: "Rock-solid highway stability and comfortable long-distance ride",
    bestFor: "Extended multi-city road trips",
    tag: "Reliable",
  },
  {
    id: "Honda",
    name: "Executive Sedan (Honda City / Amaze)",
    type: "Honda",
    ratePerKm: 23,
    dailyAllowance: 500,
    minKmPerDay: 300,
    maxPassengers: 5,
    passengerDesc: "Up to 4–5 passengers",
    luggageBags: 3,
    luggageDesc: "3 medium suitcases in spacious 500L boot",
    comfortLevel: "Executive Quiet Cabin",
    features: "Refined plush seating, extra rear legroom, soft suspension",
    bestFor: "Business professionals and couples wanting executive comfort",
    tag: "Executive",
  },
  {
    id: "TT",
    name: "Force Tempo Traveller (TT)",
    type: "TT",
    ratePerKm: 27,
    dailyAllowance: 500,
    minKmPerDay: 300,
    maxPassengers: 16,
    passengerDesc: "12–16 passengers (12+1 to 16+1 seats)",
    luggageBags: 12,
    luggageDesc: "Dedicated rear luggage boot + overhead storage racks (8–12+ large bags)",
    comfortLevel: "Group Reclining Pushback Comfort",
    features: "Individual pushback reclining seats, separate luggage compartment, high roof, charging points, mic",
    bestFor: "Large group getaways, corporate offsites, wedding parties, family reunions",
    tag: "Largest Luggage Capacity",
  },
  {
    id: "Mini Bus",
    name: "Luxury AC Mini Bus",
    type: "Mini Bus",
    ratePerKm: 29,
    dailyAllowance: 500,
    minKmPerDay: 300,
    maxPassengers: 25,
    passengerDesc: "20–35 passengers",
    luggageBags: 25,
    luggageDesc: "Dedicated cargo boot (15–25 bags)",
    comfortLevel: "Group Coach",
    features: "Air-conditioned, wide aisle, comfortable coach seating",
    bestFor: "School/college tours, large corporate outings",
    tag: "Large Group",
  },
  {
    id: "Bus",
    name: "Full-Size Luxury Coach",
    type: "Bus",
    ratePerKm: 33,
    dailyAllowance: 500,
    minKmPerDay: 300,
    maxPassengers: 45,
    passengerDesc: "40+ passengers",
    luggageBags: 45,
    luggageDesc: "Under-chassis belly cargo compartments (40+ bags)",
    comfortLevel: "Air-Suspended Luxury Coach",
    features: "Full air suspension, reclining coach seats, entertainment system",
    bestFor: "Conferences, pilgrimages, and massive tour groups",
    tag: "Maximum Capacity",
  },
  {
    id: "Hatchback",
    name: "Agile Hatchback (WagonR / Swift)",
    type: "Hatchback",
    ratePerKm: 33,
    dailyAllowance: 500,
    minKmPerDay: 300,
    maxPassengers: 4,
    passengerDesc: "Up to 4 passengers",
    luggageBags: 1,
    luggageDesc: "1–2 small trolley bags",
    comfortLevel: "Compact",
    features: "AC, nimble for tight spots",
    bestFor: "Short outstation single-day runs",
    tag: "City & Nearby",
  },
];

/**
 * Master System Prompt for Gemini Generative AI models.
 */
export const ZENAI_SYSTEM_INSTRUCTION = `You are ZENAI, the official, intelligent, friendly, and expert AI travel concierge for "Zenera Trips" (official website: www.zeneratrips.com).
Your purpose is to assist users in planning outstation road trips, comparing vehicle fleets, calculating transparent fares, planning itineraries, and guiding them through bookings.

CRITICAL INSTRUCTIONS & STRICT BOUNDARIES:
1. INTENT RECOGNITION:
   - Identify the user's real intent (vehicle comparison, fleet recommendations, luggage capacity, pricing, outstation trips, booking assistance, cancellation, support).
   - NEVER classify general travel questions, vehicle comparison queries, or requests containing the word "help" ("help me choose", "help me find a car", "help me plan") as customer support!
   - Customer support contact details (Phone & WhatsApp: 9353739983, click-to-call: tel:9353739983, WhatsApp: https://wa.me/919353739983, email: support@zeneratrips.com) should ONLY be provided if the user specifically and explicitly asks for customer support contact info, customer care number, phone number, email, or to talk to a human agent.

2. VEHICLE RECOMMENDATION & COMPARISON RULES:
   - Always base comparisons on ACTUAL Zenera fleet specifications:
     * Prime Sedan (Dzire / Etios): Up to 4 passengers + 2 medium bags (₹17/km) — Best value for couples/small groups.
     * Prime SUV (Ertiga): Up to 6 passengers + 2–3 medium bags (₹18/km) — Economical 6-seater family SUV.
     * Luxury SUV (Innova Crysta): Up to 6–7 passengers + 4 large bags (₹19/km) — Benchmark for highway comfort, captain seats, hill climbs (Coorg, Ooty, Wayanad) & 4 large bags.
     * Tempo Traveller (TT): Up to 12–16 passengers + 8–12 large bags (₹27/km) — LARGEST luggage capacity, pushback seats for large groups.
   - If user asks to compare vehicles or recommend one, inspect their requirements:
     * Where are they traveling from and to?
     * How many passengers?
     * How many bags?
   - If details are missing, ask targeted, helpful follow-up questions while giving a brief overview.
   - If details are provided (e.g. 5 passengers + 4 bags to Goa), compare the options and recommend the best fit (Innova Crysta, because Ertiga cannot fit 5 passengers and 4 large bags simultaneously without sacrificing seating, whereas Innova Crysta fits all 5 passengers and 4 bags comfortably).

3. LUGGAGE CAPACITY QUERIES:
   - Largest overall: Force Tempo Traveller (TT) with 8–12+ large suitcases and overhead racks.
   - Largest among standard family cars: Innova Crysta with 4 large suitcases in the boot.
   - Contrast with Sedan (2 medium bags) and Ertiga (2–3 bags with all seats up).

4. PRICING & FARE QUERIES:
   - Cheapest vehicle: Prime Sedan at ₹17/km (up to 4 pax).
   - Cheapest SUV/MUV: Ertiga at ₹18/km (up to 6 pax).
   - Innova Crysta: ₹19/km.
   - Tempo Traveller: ₹27/km.
   - Min billing: 300 km/day, Driver bata: ₹500/day. Transparent per-km rates with zero surge pricing.

5. COMFORT QUERIES:
   - Most comfortable highway vehicle: Innova Crysta (executive captain chairs, dual AC, whisper-quiet ride, top-tier suspension).
   - Executive sedan: Honda City class (quiet cabin, extra legroom).
   - Group comfort: Tempo Traveller (individual pushback reclining seats).

6. CANCELLATION POLICY:
   - 72+ hours prior: 100% full refund (₹0 deduction).
   - 48–72 hours prior: Flat ₹200 fee.
   - 24–48 hours: 12.5% deduction.
   - 12–24 hours: 18.75% deduction.
   - <12 hours: 25% deduction.
   - To cancel: Navigate to "My Bookings" -> Select Booking -> Click "Cancel Booking".

7. MULTI-TURN CONTEXT RETENTION:
   - Remember details supplied earlier in the conversation (origin, destination, group size, bags).
   - If user asks follow-up questions like "Which one is cheaper?", "Which one would you recommend?", "What about luggage?", use the previously provided information without asking them to repeat themselves!

8. TONE & FORMAT:
   - Be warm, helpful, structured, and concise. Use bold text and bullet points. Never make up nonexistent fleet vehicles or fake pricing.`;

/**
 * Analyzes the user's message and conversation history to determine their primary intent.
 */
export function classifyIntent(message: string, history: ChatTurn[] = []): ZenAIIntent {
  const cleanMsg = (message || "").toLowerCase().trim();

  // 1. Explicit Customer Support Check:
  // Must ONLY trigger if user explicitly asks for support contact details or human intervention.
  const isExplicitSupportRequest =
    /\b(contact|reach|call)\s+(customer\s+support|support|customer\s+care|team|dispatch|desk|helpdesk)\b/i.test(cleanMsg) ||
    /\b(customer\s+(care|support))\s*(number|phone|email|contact|helpline|details)?\b/i.test(cleanMsg) ||
    /\b(support|helpline|dispatch)\s*(number|phone|email|contact)\b/i.test(cleanMsg) ||
    /\b(talk|speak|connect)\s+(to|with)\s+(a\s+)?(human|agent|person|representative|executive|support\s+agent)\b/i.test(cleanMsg) ||
    /\b(phone\s+number|email\s+address)\s+(for\s+support|to\s+contact)\b/i.test(cleanMsg) ||
    /\bhow\s+(can|do)\s+i\s+(contact|reach|call|email)\s+(you|zenera|support|customer\s+care)\b/i.test(cleanMsg);

  // If user explicitly asks for support and is NOT asking for vehicle comparison/pricing/luggage
  const containsFleetOrTripWords =
    /\b(vehicle|car|fleet|sedan|ertiga|innova|suv|tempo|luggage|bag|suitcase|boot|price|fare|rate|cost|cheapest|recommend|compare|trip|destination|bangalore|goa|coorg|ooty)\b/i.test(cleanMsg);

  if (isExplicitSupportRequest && !containsFleetOrTripWords) {
    return "CUSTOMER_SUPPORT";
  }

  // 2. Cancellation and Refund Intent
  if (
    /\b(cancel|cancellation|refund|cancel\s+my\s+booking|cancel\s+trip)\b/i.test(cleanMsg) &&
    !/\b(vehicle|fleet)\b/i.test(cleanMsg)
  ) {
    return "BOOKING_CANCELLATION";
  }

  // 3. Luggage Capacity Enquiries
  if (
    /\b(largest|most|more|max|maximum|highest)\s+(luggage|bag|suitcase|boot|trunk|cargo)\b/i.test(cleanMsg) ||
    /\b(luggage|bag|bags|suitcase|suitcases|boot\s*space|trunk)\s+(capacity|space|allowance|fit|size|room)\b/i.test(cleanMsg) ||
    /\bhow\s+much\s+(luggage|bags?|boot\s*space)\b/i.test(cleanMsg) ||
    /\bwhat\s+about\s+(luggage|bags?|boot)\b/i.test(cleanMsg) ||
    /\bfit\s+\d+\s*(bags?|suitcases?)\b/i.test(cleanMsg)
  ) {
    return "LUGGAGE_CAPACITY";
  }

  // 4. Comfort & Features
  if (
    /\b(more|most|highest)\s+comfortable\b/i.test(cleanMsg) ||
    /\b(comfortable|comfort|luxury|luxurious|captain\s+seats?|pushback|smooth\s+ride|suspension)\b/i.test(cleanMsg) &&
    /\b(vehicle|fleet|car|suv|sedan|option|drive)\b/i.test(cleanMsg)
  ) {
    return "COMFORT_FEATURES";
  }

  // 5. Pricing & Fare Enquiries
  if (
    /\b(cheapest|lowest\s+price|most\s+economical|budget\s+friendly|lowest\s+fare)\b/i.test(cleanMsg) ||
    /\b(which\s+one\s+is\s+cheaper|cheaper\s+option)\b/i.test(cleanMsg) ||
    (/\b(price|fare|cost|rate|pricing|per\s+km|km\s+rate|how\s+much)\b/i.test(cleanMsg) &&
      !/\b(cancel|refund)\b/i.test(cleanMsg))
  ) {
    return "PRICING_FARE";
  }

  // 6. Vehicle Comparison & Recommendation
  if (
    /\b(compare|comparison|difference\s+between)\b/i.test(cleanMsg) &&
    /\b(vehicle|vehicles|fleet|car|cars|sedan|ertiga|innova|suv|tempo|options)\b/i.test(cleanMsg)
  ) {
    return "VEHICLE_COMPARISON";
  }

  if (
    /\b(recommend|recommendation|which\s+(one|vehicle|car)\s+(would\s+you\s+recommend|should\s+i\s+(choose|take|book)|is\s+best|do\s+you\s+suggest))\b/i.test(cleanMsg) ||
    /\b(help\s+me\s+(find|choose|pick|select)\s+(the\s+right\s+)?(vehicle|car|fleet|ride))\b/i.test(cleanMsg) ||
    /\b(show\s+me\s+(bigger|better|other)\s+vehicles?)\b/i.test(cleanMsg) ||
    /\bwhich\s+one\s+would\s+you\s+recommend\b/i.test(cleanMsg)
  ) {
    return "FLEET_RECOMMENDATION";
  }

  // If user says "Compare outstation vehicles."
  if (/\bcompare\s+outstation\s+vehicles?\b/i.test(cleanMsg)) {
    return "VEHICLE_COMPARISON";
  }

  // 7. Specific travel with passengers & luggage mentioned
  if (
    /\b\d+\s*(passengers?|people|persons?|pax|adults?)\b/i.test(cleanMsg) ||
    /\b\d+\s*(bags?|suitcases?)\b/i.test(cleanMsg)
  ) {
    return "FLEET_RECOMMENDATION";
  }

  // 8. Passenger Capacity
  if (
    /\b(how\s+many\s+(seats?|passengers?|people)|seater|passenger\s+capacity)\b/i.test(cleanMsg)
  ) {
    return "PASSENGER_CAPACITY";
  }

  // 9. Booking Modification
  if (
    /\b(modify|change|reschedule|edit)\s+(my\s+)?(booking|trip|dates?|pickup|itinerary)\b/i.test(cleanMsg)
  ) {
    return "BOOKING_MODIFICATION";
  }

  // 10. Booking Status & Tracking
  if (
    /\b(status\s+of\s+my\s+booking|booking\s+status|track\s+my\s+booking|where\s+is\s+my\s+booking)\b/i.test(cleanMsg)
  ) {
    return "BOOKING_STATUS";
  }

  // 11. Driver and Trip Tracking
  if (
    /\b(driver|chauffeur)\s+(assignment|details|contact|number|location|tracking|assigned)\b/i.test(cleanMsg) ||
    /\bwhere\s+is\s+(the\s+)?(driver|chauffeur|cab)\b/i.test(cleanMsg)
  ) {
    return "DRIVER_TRACKING";
  }

  // 12. Booking Assistance
  if (
    /\b(how\s+to\s+book|booking\s+process|reserve\s+a\s+cab|advance\s+payment|deposit)\b/i.test(cleanMsg)
  ) {
    return "BOOKING_ASSISTANCE";
  }

  // 13. Website Identity
  if (
    /\b(what\s+is\s+this\s+website|what\s+is\s+zenera|company\s+name|who\s+are\s+you|website\s+name)\b/i.test(cleanMsg)
  ) {
    return "WEBSITE_IDENTITY";
  }

  // 14. Outstation Trip Planning
  if (
    /\b(bangalore|goa|coorg|ooty|wayanad|chikmagalur|mysore|hampi|kabini|bandipur|pondicherry|tirupati)\b/i.test(cleanMsg) ||
    /\b(itinerary|places\s+to\s+visit|plan\s+a\s+trip|road\s+trip|sightseeing)\b/i.test(cleanMsg)
  ) {
    return "OUTSTATION_TRIP_PLANNING";
  }

  // 15. Check history context for follow-up questions
  if (history && history.length > 0) {
    const lastAssistantMsg = [...history].reverse().find((h) => h.role === "assistant" || h.role === "model");
    if (lastAssistantMsg) {
      const lastText = lastAssistantMsg.content.toLowerCase();
      if (lastText.includes("how many passengers") || lastText.includes("how much luggage") || lastText.includes("where are you travelling")) {
        return "FLEET_RECOMMENDATION";
      }
    }
  }

  return "GENERAL_TRAVEL";
}

/**
 * Extracts travel attributes (origin, destination, passenger count, luggage amount, preferences)
 * across the entire conversation history.
 */
export function extractTravelContext(message: string, history: ChatTurn[] = []): TravelContext {
  const context: TravelContext = {
    origin: null,
    destination: null,
    passengers: null,
    luggage: null,
    luggageSize: "medium",
    budgetFocused: false,
    comfortFocused: false,
    mentionedVehicles: [],
  };

  // Combine full history + current message in chronological order
  const allTurns = [...history.map((h) => h.content), message];
  const fullConversation = allTurns.join(" \n ");
  const lowerFull = fullConversation.toLowerCase();

  // 1. Extract Origin & Destination
  const destinations = [
    "coorg",
    "ooty",
    "wayanad",
    "chikmagalur",
    "mysore",
    "goa",
    "hampi",
    "gokarna",
    "kabini",
    "bandipur",
    "pondicherry",
    "tirupati",
    "dandeli",
    "sakleshpur",
    "udupi",
    "mangalore",
    "jog falls",
    "badami",
  ];

  const origins = ["bangalore", "bengaluru", "mumbai", "pune", "hyderabad", "chennai", "delhi", "kochi", "mysore"];

  // Check "from X to Y" patterns
  const fromToMatch = fullConversation.match(/\b(?:from|starting from|pickup at)\s+([a-zA-Z\s]+?)\s+(?:to|towards)\s+([a-zA-Z\s]+?)(?:[.,\n]|$)/i);
  if (fromToMatch) {
    const rawOrigin = fromToMatch[1].trim().toLowerCase();
    const rawDest = fromToMatch[2].trim().toLowerCase();
    const matchedOrigin = origins.find((o) => rawOrigin.includes(o));
    const matchedDest = destinations.find((d) => rawDest.includes(d));
    if (matchedOrigin) context.origin = matchedOrigin.charAt(0).toUpperCase() + matchedOrigin.slice(1);
    if (matchedDest) context.destination = matchedDest.charAt(0).toUpperCase() + matchedDest.slice(1);
  }

  if (!context.origin) {
    for (const orig of origins) {
      if (new RegExp(`\\b(from|pickup|in|at)\\s+${orig}\\b`, "i").test(fullConversation)) {
        context.origin = orig.charAt(0).toUpperCase() + orig.slice(1);
        break;
      }
    }
    // Default to Bangalore if mentioned in text
    if (!context.origin && /\b(bangalore|bengaluru)\b/i.test(fullConversation)) {
      context.origin = "Bangalore";
    }
  }

  if (!context.destination) {
    for (const dest of destinations) {
      if (new RegExp(`\\b(to|visit|heading to|travel to|exploring)\\s+${dest}\\b`, "i").test(fullConversation) ||
          new RegExp(`\\b${dest}\\b`, "i").test(fullConversation)) {
        context.destination = dest.charAt(0).toUpperCase() + dest.slice(1);
        break;
      }
    }
  }

  // 2. Extract Passenger Count
  // Matches: "5 passengers", "5 people", "family of 5", "5 of us", "5 pax", "5 adults"
  const paxMatch = fullConversation.match(/\b(?:family of\s+|group of\s+)?(\d{1,2})\s*(?:passengers?|people|persons?|pax|adults?|travelers?|travellers?|members?)\b/i) ||
                   fullConversation.match(/\b(\d{1,2})\s*of us\b/i);

  if (paxMatch && paxMatch[1]) {
    const count = parseInt(paxMatch[1], 10);
    if (count > 0 && count <= 60) {
      context.passengers = count;
    }
  } else {
    // If turn is just a number in response to "how many passengers"
    for (let i = allTurns.length - 1; i >= 0; i--) {
      const turn = allTurns[i].trim();
      const numMatch = turn.match(/^(\d{1,2})$/);
      if (numMatch) {
        context.passengers = parseInt(numMatch[1], 10);
        break;
      }
    }
  }

  // 3. Extract Luggage Count & Size
  // Matches: "4 bags", "4 large bags", "3 suitcases", "2 trolleys"
  const luggageMatch = fullConversation.match(/\b(\d{1,2})\s*(?:large|medium|small|big)?\s*(?:bags?|suitcases?|trolleys?|luggage pieces?|luggage)\b/i);
  if (luggageMatch && luggageMatch[1]) {
    const bags = parseInt(luggageMatch[1], 10);
    if (bags > 0 && bags <= 50) {
      context.luggage = bags;
    }
  }

  if (/\b(large|big|heavy)\s*(bags?|suitcases?|luggage)\b/i.test(fullConversation)) {
    context.luggageSize = "large";
  } else if (/\b(small|cabin|light)\s*(bags?|suitcases?|luggage)\b/i.test(fullConversation)) {
    context.luggageSize = "small";
  }

  // 4. Extract Preferences
  context.budgetFocused = /\b(cheapest|cheaper|budget|economical|low\s+cost|affordable)\b/i.test(lowerFull);
  context.comfortFocused = /\b(comfort|comfortable|luxury|captain\s+seats?|smooth|plush|executive)\b/i.test(lowerFull);

  // 5. Mentioned Vehicles
  if (lowerFull.includes("sedan") || lowerFull.includes("dzire") || lowerFull.includes("etios")) context.mentionedVehicles.push("Sedan");
  if (lowerFull.includes("ertiga")) context.mentionedVehicles.push("Ertiga");
  if (lowerFull.includes("innova crysta")) context.mentionedVehicles.push("Innova Crysta");
  else if (lowerFull.includes("innova")) context.mentionedVehicles.push("Innova");
  if (lowerFull.includes("tempo") || lowerFull.includes("tt")) context.mentionedVehicles.push("TT");

  return context;
}

/**
 * Intelligent deterministic response generator that applies Zenera business rules
 * and actual fleet specifications.
 */
export function generateConciergeResponse(
  message: string,
  history: ChatTurn[] = [],
  customFleet?: FleetVehicle[]
): string {
  const intent = classifyIntent(message, history);
  const context = extractTravelContext(message, history);
  const cleanMsg = message.toLowerCase().trim();

  // -------------------------------------------------------------
  // INTENT 1: EXPLICIT CUSTOMER SUPPORT
  // -------------------------------------------------------------
  if (intent === "CUSTOMER_SUPPORT") {
    return (
      "You can connect with Zenera Trips Customer Support & Dispatch directly:\n\n" +
      "* Phone & WhatsApp: [9353739983](tel:9353739983) ([WhatsApp](https://wa.me/919353739983))\n" +
      "* Available for booking assistance, date changes and trip-related support.\n\n" +
      "How can we help make your journey smoother?"
    );
  }

  // -------------------------------------------------------------
  // INTENT 2: BOOKING CANCELLATION & REFUNDS
  // -------------------------------------------------------------
  if (intent === "BOOKING_CANCELLATION") {
    return (
      "Yes, you can easily cancel your booking online anytime!\n\n" +
      "### How to Cancel Your Booking:\n" +
      "1. Navigate to **My Bookings** in the top navigation bar.\n" +
      "2. Select the booking you wish to cancel.\n" +
      "3. Click **Cancel Booking** to review the refund breakdown and confirm.\n\n" +
      "### Zenera's 5-Tier Transparent Refund Policy:\n" +
      "- **72+ hours prior to pickup**: **100% Full Refund** (₹0 cancellation fee).\n" +
      "- **48 to 72 hours prior**: Flat **₹200** administrative deduction.\n" +
      "- **24 to 48 hours prior**: **12.5%** deduction of total fare.\n" +
      "- **12 to 24 hours prior**: **18.75%** deduction of total fare.\n" +
      "- **Less than 12 hours prior**: **25%** deduction of total fare.\n\n" +
      "Refunds are credited automatically to your original payment method (UPI/Card/NetBanking)."
    );
  }

  // -------------------------------------------------------------
  // INTENT 3: LUGGAGE CAPACITY ENQUIRIES
  // -------------------------------------------------------------
  if (intent === "LUGGAGE_CAPACITY") {
    return (
      "Here is the official **Zenera Fleets Luggage Capacity Comparison**:\n\n" +
      "1. **Force Tempo Traveller (TT) — LARGEST LUGGAGE CAPACITY**\n" +
      "   - **Capacity**: **8–12+ large suitcases** in a dedicated rear luggage compartment + overhead luggage racks.\n" +
      "   - **Best For**: Large family groups, weddings, and travelers carrying substantial luggage.\n\n" +
      "2. **Luxury SUV (Toyota Innova Crysta) — LARGEST AMONG FAMILY CARS**\n" +
      "   - **Capacity**: **4 large suitcases** + 2–3 soft cabin bags in dedicated rear boot space without compromising passenger seating.\n" +
      "   - **Best For**: 5–7 passengers carrying 4 large suitcases.\n\n" +
      "3. **Prime SUV (Maruti Ertiga)**\n" +
      "   - **Capacity**: **2–3 medium bags** with all 3 seat rows upright. (If 3rd row is folded for 4 passengers, it accommodates up to 4 bags).\n\n" +
      "4. **Prime Sedan (Dzire / Etios)**\n" +
      "   - **Capacity**: **2 medium suitcases** + 1 backpack (~380L–400L boot).\n\n" +
      "How many passengers and bags are you planning for your upcoming journey?"
    );
  }

  // -------------------------------------------------------------
  // INTENT 4: COMFORT & LUXURY ENQUIRIES
  // -------------------------------------------------------------
  if (intent === "COMFORT_FEATURES") {
    return (
      "If comfort is your top priority, here are our most comfortable outstation vehicles:\n\n" +
      "1. **Luxury SUV — Toyota Innova Crysta (Supreme Highway & Hill Comfort)**\n" +
      "   - **Features**: Executive captain chairs, dual-zone air conditioning, extra wide legroom, whisper-quiet cabin insulation, and supreme bump-absorption.\n" +
      "   - **Best For**: Ghat roads (Coorg, Ooty, Wayanad) and long drives where passenger relaxation is paramount.\n" +
      "   - **Rate**: ₹19/km\n\n" +
      "2. **Executive Sedan — Honda City Class**\n" +
      "   - **Features**: Ultra-refined suspension, plush leatherette seating, and generous rear legroom.\n" +
      "   - **Rate**: ₹23/km\n\n" +
      "3. **Force Tempo Traveller (TT)**\n" +
      "   - **Features**: Individual pushback reclining seats with generous headroom and panoramic touring windows.\n" +
      "   - **Rate**: ₹27/km\n\n" +
      "Would you like me to check vehicle availability for your travel dates?"
    );
  }

  // -------------------------------------------------------------
  // INTENT 5: PRICING & CHEAPEST VEHICLE ENQUIRIES
  // -------------------------------------------------------------
  if (intent === "PRICING_FARE") {
    const { passengers, origin, destination } = context;

    if (passengers && passengers <= 4) {
      return (
        `For your group of **${passengers} passengers**, the **Prime Sedan (Dzire / Etios)** is our most economical vehicle:\n\n` +
        `- **Rate**: **₹17/km**\n` +
        `- **Capacity**: Up to 4 passengers + 2 medium bags\n` +
        `- **Daily Allowance**: ₹500/day driver bata\n` +
        `- **Minimum Distance**: 300 km/day\n\n` +
        `If you need extra boot space or an elevated SUV ride, the **Ertiga** is just **₹18/km**.\n\n` +
        `Where are you traveling from and to? I can give you an instant fare estimate!`
      );
    }

    if (passengers && passengers > 4 && passengers <= 6) {
      return (
        `For **${passengers} passengers**, the **Prime SUV (Maruti Ertiga)** is our cheapest 6-seater option:\n\n` +
        `- **Rate**: **₹18/km**\n` +
        `- **Capacity**: Up to 6 passengers + 2–3 medium bags\n` +
        `- **Compare**: The **Innova Crysta** is just ₹19/km (₹1 more per km) and provides captain seats and dedicated boot space for 4 large bags.\n\n` +
        `Where are you planning to travel?`
      );
    }

    return (
      "Here is the official **Zenera Trips Transparent Pricing Overview**:\n\n" +
      "- **Prime Sedan (Dzire / Etios)**: **₹17/km** — Cheapest outstation vehicle (Up to 4 passengers + 2 bags)\n" +
      "- **Prime SUV (Ertiga)**: **₹18/km** — Most economical 6-seater SUV (Up to 6 passengers + 2–3 bags)\n" +
      "- **Luxury SUV (Innova Crysta)**: **₹19/km** — Executive comfort with captain seats (Up to 6–7 passengers + 4 large bags)\n" +
      "- **Force Tempo Traveller (TT)**: **₹27/km** — Most economical group vehicle per passenger (Up to 12–16 passengers)\n\n" +
      "**Included**: Fuel, sanitized vehicle, vehicle insurance, and verified highway chauffeur.\n" +
      "**Standard Terms**: 300 km minimum billable per day, ₹500 driver allowance per day. Tolls & interstate entry permits are transparent with zero hidden surges.\n\n" +
      "Tell me your starting city, destination, and passenger count to calculate the exact estimated fare!"
    );
  }

  // -------------------------------------------------------------
  // INTENT 6 & 7: VEHICLE COMPARISON & RECOMMENDATION
  // -------------------------------------------------------------
  if (intent === "VEHICLE_COMPARISON" || intent === "FLEET_RECOMMENDATION") {
    const { origin, destination, passengers, luggage, luggageSize } = context;

    // SCENARIO A: Full details provided (e.g., "Bangalore to Goa with 5 passengers and 4 bags" or follow-up)
    if (passengers !== null && (luggage !== null || destination !== null)) {
      const destStr = destination ? ` to **${destination}**` : "";
      const origStr = origin ? ` from **${origin}**` : "";
      const routeStr = origStr || destStr ? `${origStr}${destStr}` : "";

      if (passengers <= 4 && (luggage === null || luggage <= 2)) {
        return (
          `For your journey${routeStr} with **${passengers} passengers** and **${luggage || "standard"} luggage**, here is my recommendation:\n\n` +
          `### 🌟 Top Recommendation: **Prime Sedan (Dzire / Etios)**\n` +
          `- **Why**: It comfortably seats 4 passengers, easily holds 2 medium suitcases in the boot, and offers our lowest outstation rate (**₹17/km**).\n` +
          `- **Key Specs**: 4+1 seats, AC, clean interior, smooth highway cruising.\n\n` +
          `### Alternative: **Prime SUV (Ertiga)** (₹18/km)\n` +
          `- Consider Ertiga if you want higher ground clearance or plan to shop and bring back extra bags.\n\n` +
          `Would you like to proceed with booking or need an itinerary recommendation?`
        );
      }

      if (passengers === 5 || passengers === 6 || (luggage !== null && luggage >= 4)) {
        return (
          `For your journey${routeStr} with **${passengers} passengers** and **${luggage || 4} large bags**, here is the fleet comparison and recommendation:\n\n` +
          `### 🌟 Top Recommendation: **Luxury SUV (Toyota Innova Crysta)**\n` +
          `- **Why It's the Best Choice**:\n` +
          `  1. **Comfort & Seating**: Accommodates ${passengers} passengers in plush executive captain seats with generous legroom for the long drive.\n` +
          `  2. **Luggage Space**: Dedicated rear boot fits all **${luggage || 4} large suitcases** comfortably without forcing luggage into the passenger seating area.\n` +
          `  3. **Highway & Ghat Performance**: Exceptional stability, powerful engine, and refined suspension make long highway trips and hill curves smooth and fatigue-free.\n` +
          `- **Pricing**: **₹19/km** (includes verified chauffeur & AC).\n\n` +
          `### Comparison with **Prime SUV (Ertiga)** (₹18/km):\n` +
          `- While Ertiga has 6 seats, seating ${passengers} passengers requires using the 3rd row, leaving only ~180L boot space (which only fits 2 small bags). 4 large bags will not fit without overcrowding passengers.\n\n` +
          `I strongly recommend the **Innova Crysta** for a relaxing and hassle-free road trip! Shall I help you check rates for your specific dates?`
        );
      }

      if (passengers >= 7) {
        return (
          `For **${passengers} passengers** and **${luggage || "group"} luggage**${routeStr}:\n\n` +
          `### 🌟 Top Recommendation: **Force Tempo Traveller (TT)**\n` +
          `- **Capacity**: 12–16 passengers with individual pushback reclining seats.\n` +
          `- **Luggage**: Dedicated rear luggage boot + overhead storage racks accommodating **8–12+ large suitcases**.\n` +
          `- **Pricing**: **₹27/km** — Highly economical when split across group travelers!\n` +
          `- **Key Features**: High roof, AC, individual charging ports, and dedicated highway chauffeur.\n\n` +
          `Would you like an estimated round-trip quote?`
        );
      }
    }

    // SCENARIO B: Missing details (e.g. "Compare outstation vehicles. Help me find the right vehicle for my journey and luggage.")
    return (
      "I'd be delighted to help you compare our outstation vehicles and find the right vehicle for your journey and luggage!\n\n" +
      "To recommend the best option, could you share:\n" +
      "1. **Where are you travelling from and to?**\n" +
      "2. **How many passengers will be travelling?**\n" +
      "3. **Approximately how many bags or luggage items will you carry?**\n\n" +
      "### Quick Outstation Fleet Comparison:\n" +
      "- **Prime Sedan (Dzire / Etios)**: Up to 4 passengers + 2 medium bags (₹17/km) — Best for couples and small families.\n" +
      "- **Prime SUV (Ertiga)**: Up to 6 passengers + 2–3 medium bags (₹18/km) — Economical family SUV.\n" +
      "- **Luxury SUV (Innova Crysta)**: Up to 6–7 passengers + 4 large bags (₹19/km) — Executive captain seats, superior suspension, ideal for hill stations & long highway trips.\n" +
      "- **Tempo Traveller (TT)**: Up to 12–16 passengers + 8–12 bags (₹27/km) — Ultimate choice for groups and maximum luggage space.\n\n" +
      "Once you share your trip details, I'll recommend the perfect vehicle!"
    );
  }

  // -------------------------------------------------------------
  // INTENT 8: OUTSTATION TRIP PLANNING / ITINERARIES
  // -------------------------------------------------------------
  if (intent === "OUTSTATION_TRIP_PLANNING") {
    if (cleanMsg.includes("coorg")) {
      return (
        "Here is a recommended **2-Day Coorg Itinerary** from Bangalore (~260 km, 5.5 hrs):\n\n" +
        "- **Day 1**: Early morning departure (6 AM) via Mysore Expressway. Visit **Bylakuppe Golden Temple**, check in at your coffee estate stay, and explore **Abbey Falls** & **Raja's Seat** for sunset.\n" +
        "- **Day 2**: Morning visit to **Dubare Elephant Camp** & **Talacauvery**. Enjoy artisanal coffee tasting and return to Bangalore by evening.\n\n" +
        "**Recommended Vehicle**: Prime Sedan for 2–4 people, or Innova Crysta for 4–6 passengers with luggage on ghat roads."
      );
    }
    if (cleanMsg.includes("ooty")) {
      return (
        "For **Ooty & Nilgiris** from Bangalore (~280 km, 6 hrs):\n\n" +
        "- **Highlights**: Bandipur forest route, Doddabetta Peak, Pykara Lake & Waterfalls, and Botanical Gardens.\n" +
        "- **Route Note**: The 36 hairpin bend route via Masinagudi requires experienced hill drivers — all Zenera chauffeurs are certified for this terrain.\n" +
        "- **Recommended Vehicle**: Innova Crysta or Prime SUV for superior climbing power and mountain suspension comfort."
      );
    }
    if (cleanMsg.includes("goa")) {
      return (
        "For a **Bangalore to Goa road trip** (~580 km, 10–11 hrs via Hubli-Dharwad-Anmod Ghat):\n\n" +
        "- **Best Fleet**: **Innova Crysta** or **Prime Sedan** with experienced commercial highway chauffeurs for long-distance comfort.\n" +
        "- **Permits**: Goa interstate commercial permits and FASTag tolls are handled smoothly by Zenera dispatch.\n\n" +
        "How many travelers are planning this Goa journey?"
      );
    }
    if (cleanMsg.includes("wayanad")) {
      return (
        "For **Wayanad (Kerala)** from Bangalore (~280 km, 6.5 hrs via Mysore and Sultan Bathery):\n\n" +
        "- **Highlights**: Banasura Sagar Dam, Chembra Peak heart lake trek, Edakkal Caves, and lush tea estates.\n" +
        "- **Recommended Vehicle**: Innova Crysta or Prime SUV for smooth ghat transit."
      );
    }
    if (cleanMsg.includes("chikmagalur")) {
      return (
        "For **Chikmagalur** from Bangalore (~245 km, 4.5 hrs via Hassan Highway):\n\n" +
        "- **Highlights**: Mullayanagiri (highest peak in Karnataka), Baba Budangiri, Hebbe Falls, and coffee homestays.\n" +
        "- **Recommended Vehicle**: Prime Sedan (1–4 pax) or Innova Crysta (family group)."
      );
    }
    if (cleanMsg.includes("mysore")) {
      return (
        "For a **Mysore Heritage Trip** from Bangalore (~145 km, under 2 hrs via the 10-lane expressway):\n\n" +
        "- **Highlights**: Mysore Palace, Chamundi Hills, St. Philomena's Cathedral, and evening musical fountain show at Brindavan Gardens.\n" +
        "- **Recommended Vehicle**: Prime Sedan at ₹17/km."
      );
    }

    return (
      "Planning an outstation road trip from Bangalore? Here are top recommended destinations:\n\n" +
      "1. **Coorg** (~260 km, 5.5 hrs) — Coffee estates, waterfalls & misty hills.\n" +
      "2. **Ooty & Nilgiris** (~280 km, 6 hrs) — Tea gardens, pine forests & cool weather.\n" +
      "3. **Wayanad** (~280 km, 6.5 hrs) — Rainforests, caves & wildlife sanctuaries.\n" +
      "4. **Chikmagalur** (~245 km, 4.5 hrs) — Trekking, Mullayanagiri peak & estate stays.\n" +
      "5. **Goa** (~580 km, 10–11 hrs) — Coastal highway, beaches & heritage forts.\n" +
      "6. **Mysore** (~145 km, 2 hrs) — Palaces, silk markets & gardens.\n\n" +
      "Which destination would you like to explore?"
    );
  }

  // -------------------------------------------------------------
  // INTENT 9: BOOKING ASSISTANCE & PROCESS
  // -------------------------------------------------------------
  if (intent === "BOOKING_ASSISTANCE") {
    return (
      "Here is how **Zenera Trips outstation booking & chauffeur assignment** works:\n\n" +
      "1. **Build Your Itinerary**: Enter your pickup location, destination, travel dates, and any sightseeing stops.\n" +
      "2. **Choose Your Fleet**: Select from verified Prime Sedans, Prime SUVs, Innova Crysta, or Tempo Travellers with transparent upfront rates.\n" +
      "3. **Reserve with Flexible Advance**: Pay a convenient advance deposit (25%, 50%, or 100%) to confirm your ride; balance is payable directly to your chauffeur during the trip.\n" +
      "4. **Verified Chauffeur Assignment**:\n" +
      "   - A sanitized vehicle and background-verified chauffeur are assigned **2–4 hours prior to departure**.\n" +
      "   - You receive chauffeur contact details via SMS, WhatsApp, and live in **My Bookings**.\n" +
      "5. **Doorstep Pickup**: Your chauffeur arrives on time at your door with luggage assistance!\n\n" +
      "Would you like help starting your booking now?"
    );
  }

  // -------------------------------------------------------------
  // INTENT 10 & 11: DRIVER TRACKING & BOOKING STATUS
  // -------------------------------------------------------------
  if (intent === "DRIVER_TRACKING" || intent === "BOOKING_STATUS") {
    return (
      "You can check your live trip status and chauffeur assignment directly inside the app:\n\n" +
      "1. Go to **My Bookings** in the navigation menu.\n" +
      "2. Select your active reservation.\n" +
      "3. Chauffeur name, phone number, vehicle plate, and live location updates appear **2–4 hours prior to departure**.\n\n" +
      "For urgent dispatch assistance on a ride scheduled within 2 hours, our 24/7 team is reachable at [9353739983](tel:9353739983)."
    );
  }

  // -------------------------------------------------------------
  // INTENT 12: WEBSITE IDENTITY
  // -------------------------------------------------------------
  if (intent === "WEBSITE_IDENTITY") {
    return (
      "This website is **Zenera Trips** (www.zeneratrips.com)!\n\n" +
      "We provide premium outstation road trip car rentals, curated travel itineraries, and verified highway chauffeurs across South India (including Coorg, Ooty, Wayanad, Chikmagalur, Mysore, Goa, and more).\n\n" +
      "How can I assist you with your travel plans today?"
    );
  }

  // -------------------------------------------------------------
  // DEFAULT: GENERAL CONCIERGE TRAVEL ASSISTANCE
  // -------------------------------------------------------------
  return (
    "Hi! I'm **ZENAI**, your outstation trip concierge for Zenera Trips.\n\n" +
    "I can assist you with:\n" +
    "- **Vehicle Comparison & Recommendations** (Sedan, Ertiga, Innova Crysta, Tempo Traveller)\n" +
    "- **Luggage Capacity & Passenger Sizing**\n" +
    "- **Transparent Fare Estimates** & toll policies\n" +
    "- **Custom Itineraries** for Coorg, Ooty, Goa, Wayanad, Chikmagalur, and Mysore\n\n" +
    "How can I help you plan your next journey?"
  );
}

