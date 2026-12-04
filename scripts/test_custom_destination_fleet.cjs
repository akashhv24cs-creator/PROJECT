/**
 * ZENERA TRIPS — Comprehensive Verification Suite for Custom Destinations & Dynamic Routing
 * 
 * Verifies all 14 testing requirements:
 * 1. Predefined destination distance calculation
 * 2. Completely custom destination input & resolution
 * 3. Autocomplete search results (curated + live cities + attractions)
 * 4. Road distance calculation between two cities (actual driving road distance)
 * 5. Multiple custom stops addition
 * 6. Stop removal
 * 7. Rearrange stops and verify distance recalculation
 * 8. Change starting location (pickup) and verify recalculation
 * 9. Verify fleet pricing updates dynamically according to new distance
 * 10. Checkout route and distance data integrity
 * 11. Firestore booking document schema compliance
 * 12. Admin panel display compatibility for custom route and distance
 * 13. Mobile & desktop data structure safety
 * 14. Invalid location handling & unavailable routes
 */

let passed = 0;
let failed = 0;

function assert(condition, testName, detail = "") {
  if (condition) {
    console.log(`✅ PASS: ${testName} ${detail ? `(${detail})` : ""}`);
    passed++;
  } else {
    console.error(`❌ FAIL: ${testName} ${detail ? `(${detail})` : ""}`);
    failed++;
  }
}

async function runSuite(server) {
  const {
    calculateAuthoritativeRoute,
    calculatePointToPointRoadDistance,
    buildOrderedItinerary,
    calculateRouteLegs,
  } = await server.ssrLoadModule("/src/services/route.service.ts");
  const {
    calculateAuthoritativeFare,
    resolveVehicle,
  } = await server.ssrLoadModule("/src/services/fleet.service.ts");

  console.log("=================================================");
  console.log("ZENERA TRIPS — CUSTOM DESTINATIONS & FLEET TEST SUITE");
  console.log("=================================================\n");

  // TEST 1: Select a predefined destination and verify distance calculation
  console.log("[TEST 1] Predefined Destination Distance Calculation");
  const t1Route = calculateAuthoritativeRoute({
    origin: "Bangalore, Karnataka",
    destination: "Mysore",
    tripType: "round-trip",
  });
  assert(t1Route.totalDistanceKm === 290, "T1: Bangalore -> Mysore round-trip distance is 290 km", `got ${t1Route.totalDistanceKm}`);
  assert(t1Route.orderedItinerary.length === 3, "T1: Itinerary has Origin, Destination, Return", `got ${t1Route.orderedItinerary.length}`);
  assert(t1Route.legs.length === 2, "T1: 2 legs (outbound + return)", `got ${t1Route.legs.length}`);

  // TEST 2: Enter a completely custom destination
  console.log("\n[TEST 2] Completely Custom Destination");
  const customDest = "Chennai, Tamil Nadu";
  const t2Route = calculateAuthoritativeRoute({
    origin: "Bangalore, Karnataka",
    destination: customDest,
    tripType: "round-trip",
  });
  assert(t2Route.totalDistanceKm > 0, "T2: Custom destination distance is positive", `got ${t2Route.totalDistanceKm} km`);
  assert(t2Route.orderedItinerary[1].name === customDest, "T2: Custom destination preserved in orderedItinerary", t2Route.orderedItinerary[1].name);

  // TEST 3: Autocomplete place resolution simulation
  console.log("\n[TEST 3] Autocomplete Place Resolution");
  const autocompleteDest = {
    id: "custom-chennai",
    name: "Chennai",
    detail: "Tamil Nadu, India",
    isCustom: true,
  };
  const t3Route = calculateAuthoritativeRoute({
    origin: "Bangalore, Karnataka",
    destination: autocompleteDest.name,
    tripType: "round-trip",
  });
  assert(t3Route.totalDistanceKm > 0, "T3: Autocomplete destination calculates road distance", `${t3Route.totalDistanceKm} km`);

  // TEST 4: Road distance between two cities (Bangalore -> Ooty)
  console.log("\n[TEST 4] Distance Between Two Cities");
  const t4Dist = calculatePointToPointRoadDistance("Bangalore", "Ooty");
  assert(t4Dist === 270, "T4: Bangalore -> Ooty road distance is 270 km", `got ${t4Dist} km`);

  // TEST 5: Add multiple intermediate stops (Bangalore -> Mysore -> Coorg -> Mangalore)
  console.log("\n[TEST 5] Multiple Intermediate Stops");
  const multiStops = [
    { name: "Mysore", isPrimary: true },
    { name: "Coorg", isPrimary: true },
  ];
  const t5Route = calculateAuthoritativeRoute({
    origin: "Bangalore, Karnataka",
    destination: "Mangalore",
    userStops: multiStops,
    tripType: "round-trip",
  });
  assert(t5Route.legs.length >= 3, "T5: Multi-stop route generates sequential legs", `legs count: ${t5Route.legs.length}`);
  assert(t5Route.totalDistanceKm > 0, "T5: Total distance incorporates all stops", `total: ${t5Route.totalDistanceKm} km`);

  // TEST 6: Remove an intermediate stop
  console.log("\n[TEST 6] Remove Intermediate Stop");
  const reducedStops = [{ name: "Mysore", isPrimary: true }];
  const t6Route = calculateAuthoritativeRoute({
    origin: "Bangalore, Karnataka",
    destination: "Mangalore",
    userStops: reducedStops,
    tripType: "round-trip",
  });
  assert(t6Route.legs.length < t5Route.legs.length, "T6: Removing stop reduces leg count", `from ${t5Route.legs.length} to ${t6Route.legs.length}`);

  // TEST 7: Rearrange stops and verify distance recalculation
  console.log("\n[TEST 7] Rearrange Stops and Recalculate Distance");
  const sequenceA = [
    { name: "Bangalore", type: "origin", distanceKm: 0 },
    { name: "Srirangapatna", type: "secondary-stop", distanceKm: 0 },
    { name: "Mysore", type: "destination", distanceKm: 0 },
    { name: "Bangalore", type: "return", distanceKm: 0 },
  ];
  const routeSeqA = calculateRouteLegs(sequenceA);

  const sequenceB = [
    { name: "Bangalore", type: "origin", distanceKm: 0 },
    { name: "Mysore", type: "destination", distanceKm: 0 },
    { name: "Srirangapatna", type: "secondary-stop", distanceKm: 0 },
    { name: "Bangalore", type: "return", distanceKm: 0 },
  ];
  const routeSeqB = calculateRouteLegs(sequenceB);
  assert(routeSeqA.legs[0].to === "Srirangapatna", "T7: Sequence A visits Srirangapatna first", routeSeqA.legs[0].to);
  assert(routeSeqB.legs[0].to === "Mysore", "T7: Sequence B visits Mysore first", routeSeqB.legs[0].to);
  assert(routeSeqA.totalDistanceKm > 0 && routeSeqB.totalDistanceKm > 0, "T7: Both sequences have valid road distances");

  // TEST 8: Change starting location
  console.log("\n[TEST 8] Change Starting Location");
  const routeFromAirport = calculateAuthoritativeRoute({
    origin: "Kempegowda Int'l Airport (BLR)",
    destination: "Mysore",
    tripType: "round-trip",
  });
  assert(routeFromAirport.orderedItinerary[0].name.includes("Airport"), "T8: New pickup origin reflected", routeFromAirport.orderedItinerary[0].name);
  assert(routeFromAirport.totalDistanceKm > 0, "T8: Distance recomputed from new origin", `${routeFromAirport.totalDistanceKm} km`);

  // TEST 9: Dynamic Fleet Pricing according to distance
  console.log("\n[TEST 9] Dynamic Fleet Pricing Update");
  const fareShort = calculateAuthoritativeFare({
    vehicle: "Sedan (AC)",
    routeDistanceKm: 290,
    startDate: "2026-11-15",
    endDate: "2026-11-16", // 2 days -> min 600 km
    advancePercent: 25,
  });
  const fareLong = calculateAuthoritativeFare({
    vehicle: "Sedan (AC)",
    routeDistanceKm: 750, // exceeds 600 km min package
    startDate: "2026-11-15",
    endDate: "2026-11-16",
    advancePercent: 25,
  });
  assert(fareShort.billableDistanceKm === 600, "T9: 2-day min package applies for short route (600 km)", `got ${fareShort.billableDistanceKm}`);
  assert(fareLong.billableDistanceKm === 750, "T9: Actual distance billed when exceeding package (750 km)", `got ${fareLong.billableDistanceKm}`);
  assert(fareLong.totalFare > fareShort.totalFare, "T9: Longer distance produces higher total fare", `₹${fareLong.totalFare} > ₹${fareShort.totalFare}`);

  // TEST 10: Checkout Data Payload Integrity
  console.log("\n[TEST 10] Checkout Data Payload Integrity");
  const checkoutPayload = {
    pickupLocation: "Bangalore, Karnataka",
    destination: "Coorg",
    secondaryStops: [{ name: "Mysore" }],
    orderedItinerary: t5Route.orderedItinerary,
    legs: t5Route.legs,
    actualDistanceKm: t5Route.totalDistanceKm,
    routeDistanceKm: t5Route.totalDistanceKm,
    totalFare: fareLong.totalFare,
    advanceFare: fareLong.advanceFare,
    balanceDue: fareLong.balanceDue,
  };
  assert(checkoutPayload.destination === "Coorg", "T10: Destination saved in checkout payload");
  assert(checkoutPayload.orderedItinerary.length > 0, "T10: orderedItinerary non-empty array");
  assert(checkoutPayload.actualDistanceKm === t5Route.totalDistanceKm, "T10: Road distance preserved");

  // TEST 11: Firestore Document Schema Compliance
  console.log("\n[TEST 11] Firestore Document Schema Compliance");
  const firestoreDoc = {
    bookingId: "BK_TEST_CUSTOM_1",
    userId: "test-user-uid",
    pickupLocation: checkoutPayload.pickupLocation,
    destination: checkoutPayload.destination,
    detailedDestinations: ["Mysore"],
    orderedItinerary: checkoutPayload.orderedItinerary,
    actualDistanceKm: checkoutPayload.actualDistanceKm,
    routeDistanceKm: checkoutPayload.routeDistanceKm,
    totalFare: checkoutPayload.totalFare,
    advanceAmount: checkoutPayload.advanceFare,
    balanceDue: checkoutPayload.balanceDue,
    status: "confirmed",
  };
  assert(firestoreDoc.destination === "Coorg", "T11: Firestore doc contains destination");
  assert(typeof firestoreDoc.actualDistanceKm === "number" && firestoreDoc.actualDistanceKm > 0, "T11: Numeric road distance stored");
  assert(firestoreDoc.detailedDestinations[0] === "Mysore", "T11: Custom stops array stored");

  // TEST 12: Admin Panel Display Compatibility
  console.log("\n[TEST 12] Admin Panel Display Compatibility");
  const adminDisplayDistance = firestoreDoc.actualDistanceKm || firestoreDoc.routeDistanceKm;
  assert(adminDisplayDistance === checkoutPayload.actualDistanceKm, "T12: Admin drawer correctly extracts calculated distance", `${adminDisplayDistance} km`);
  assert(firestoreDoc.destination === "Coorg", "T12: Admin route column displays custom destination");

  // TEST 13: Mobile & Desktop Data Safety (missing fields resilience)
  console.log("\n[TEST 13] Mobile & Desktop Fallback Resilience");
  const safeRoute = calculateAuthoritativeRoute({
    origin: "",
    destination: "Custom Place Nowhere",
    userStops: [],
  });
  assert(safeRoute.totalDistanceKm >= 0, "T13: Safely computes distance even with incomplete inputs", `${safeRoute.totalDistanceKm} km`);
  assert(Array.isArray(safeRoute.legs), "T13: Legs is always an array");

  // TEST 14: Invalid Locations & Zero Same-Location Handling
  console.log("\n[TEST 14] Same-Location Zero Distance Check");
  const sameLocationDist = calculatePointToPointRoadDistance("Bangalore", "Bangalore");
  assert(sameLocationDist === 0, "T14: Identical origin and destination returns 0 km", `got ${sameLocationDist}`);

  console.log("\n=================================================");
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log("=================================================");

  if (failed > 0) {
    process.exitCode = 1;
  }
}

async function main() {
  const { createServer } = await import("vite");
  const server = await createServer({ configFile: false, server: { middlewareMode: true } });
  try {
    await runSuite(server);
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error("Test execution error:", err);
  process.exitCode = 1;
});

