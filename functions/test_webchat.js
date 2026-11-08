/**
 * Automated test script for `webchatwithzenera` and verification of mobile compatibility.
 */
const assert = require("assert");

// Mocking Firebase Admin and Firebase Functions environment if needed
console.log("=== ZENERA TRIPS: WEBCHATWITHZENERA BACKEND TESTS ===");

const functionsModule = require("./index.js");

// Verify exports
assert(typeof functionsModule.webchatwithzenera === "function" || typeof functionsModule.webchatwithzenera.run === "function", "webchatwithzenera must be exported");
assert(typeof functionsModule.chatWithZenera === "function" || typeof functionsModule.chatWithZenera.run === "function", "chatWithZenera must remain exported");
assert(typeof functionsModule.chatwithzenera === "function" || typeof functionsModule.chatwithzenera.run === "function", "chatwithzenera alias must remain exported");

console.log("✓ Export verification passed: webchatwithzenera, chatWithZenera, and chatwithzenera all exist.");

// Test Case 1: Unauthenticated request rejection
async function testUnauthenticated() {
  console.log("\n[Test 1] Testing unauthenticated call...");
  const handler = functionsModule.webchatwithzenera.run || functionsModule.webchatwithzenera;
  try {
    await handler({
      auth: null,
      data: { message: "Hello", conversationId: "test_conv_1" }
    });
    assert.fail("Should have thrown unauthenticated error");
  } catch (err) {
    assert(err.code === "unauthenticated" || err.message.includes("authentication"), "Expected unauthenticated error");
    console.log("✓ Correctly rejected unauthenticated call:", err.message);
  }
}

// Test Case 2: Empty message rejection
async function testEmptyMessage() {
  console.log("\n[Test 2] Testing empty message call...");
  const handler = functionsModule.webchatwithzenera.run || functionsModule.webchatwithzenera;
  try {
    await handler({
      auth: { uid: "test_user_123" },
      data: { message: "   ", conversationId: "test_conv_1" }
    });
    assert.fail("Should have thrown invalid-argument error");
  } catch (err) {
    assert(err.code === "invalid-argument", "Expected invalid-argument error");
    console.log("✓ Correctly rejected empty message:", err.message);
  }
}

// Test Case 3: Oversized message (> 2000 chars) rejection
async function testOversizedMessage() {
  console.log("\n[Test 3] Testing oversized message call (>2000 chars)...");
  const handler = functionsModule.webchatwithzenera.run || functionsModule.webchatwithzenera;
  const longMsg = "A".repeat(2005);
  try {
    await handler({
      auth: { uid: "test_user_123" },
      data: { message: longMsg, conversationId: "test_conv_1" }
    });
    assert.fail("Should have thrown invalid-argument error for oversized message");
  } catch (err) {
    assert(err.code === "invalid-argument", "Expected invalid-argument error");
    console.log("✓ Correctly rejected oversized message (>2000 chars):", err.message);
  }
}

// Test Case 4: Invalid payload type rejection
async function testInvalidPayloadType() {
  console.log("\n[Test 4] Testing non-string message call...");
  const handler = functionsModule.webchatwithzenera.run || functionsModule.webchatwithzenera;
  try {
    await handler({
      auth: { uid: "test_user_123" },
      data: { message: { text: "exploit" }, conversationId: "test_conv_1" }
    });
    assert.fail("Should have thrown invalid-argument error for object message");
  } catch (err) {
    assert(err.code === "invalid-argument", "Expected invalid-argument error");
    console.log("✓ Correctly rejected non-string message:", err.message);
  }
}

// Test Case 5: Conversation continuity & knowledge fallback response
async function testKnowledgeFallbackAndHistory() {
  console.log("\n[Test 5] Testing valid query response and conversation context...");
  const handler = functionsModule.webchatwithzenera.run || functionsModule.webchatwithzenera;
  
  const result = await handler({
    auth: { uid: "test_user_valid_1" },
    data: {
      message: "Can you recommend a 3-day itinerary for Coorg with a luxury SUV?",
      conversationId: "test_conv_coorg",
      history: [
        { role: "user", content: "Hi, I'm planning a trip from Bangalore." },
        { role: "assistant", content: "Hello! Zenera Trips offers premium outstation journeys. Where would you like to travel?" }
      ]
    }
  });

  assert(result && typeof result.reply === "string" && result.reply.length > 50, "Reply must be a detailed string");
  assert(result.conversationId === "test_conv_coorg", "Conversation ID must be preserved");
  console.log("✓ Received genuine travel concierge response:\n" + result.reply.substring(0, 150) + "...");
}

// Test Case 6: Cancellation policy query
async function testCancellationPolicyInquiry() {
  console.log("\n[Test 6] Testing cancellation policy knowledge retrieval...");
  const handler = functionsModule.webchatwithzenera.run || functionsModule.webchatwithzenera;
  
  const result = await handler({
    auth: { uid: "test_user_valid_2" },
    data: {
      message: "What is your refund policy if I cancel 36 hours before the trip?",
      conversationId: "test_conv_cancel"
    }
  });

  assert(result && result.reply, "Reply must exist");
  assert(result.reply.toLowerCase().includes("cancel") || result.reply.toLowerCase().includes("refund") || result.reply.toLowerCase().includes("policy"), "Should discuss cancellation policy");
  console.log("✓ Correctly answered cancellation policy question:\n" + result.reply.substring(0, 150) + "...");
}

// Test Case 7: Mobile app function compatibility
function testMobileFunctionUntouched() {
  console.log("\n[Test 7] Verifying mobile app chat function compatibility...");
  assert(functionsModule.chatWithZenera, "Mobile app function chatWithZenera must exist");
  assert(functionsModule.chatwithzenera, "Mobile app alias chatwithzenera must exist");
  assert(typeof functionsModule.chatWithZenera === "function" || typeof functionsModule.chatWithZenera.run === "function", "chatWithZenera must be a valid Cloud Function");
  console.log("✓ Mobile app function signature and exports are intact.");
}

// Test Case 8: User Reported Bug - "Compare outstation vehicles. Help me find the right vehicle for my journey and luggage."
async function testReportedBugNoUnrelatedSupport() {
  console.log("\n[Test 8] User Reported Bug: 'Compare outstation vehicles. Help me find the right vehicle...'");
  const handler = functionsModule.webchatwithzenera.run || functionsModule.webchatwithzenera;
  const result = await handler({
    auth: { uid: "test_user_valid_3" },
    data: {
      message: "Compare outstation vehicles. Help me find the right vehicle for my journey and luggage.",
      conversationId: "test_conv_bug"
    }
  });

  assert(result && result.reply, "Reply must exist");
  const replyLower = result.reply.toLowerCase();
  assert(!replyLower.includes("customer support & dispatch") && !replyLower.includes("support@zeneratrips.com"),
    "CRITICAL BUG CHECK: Must NOT respond with customer support contact info!");
  assert(replyLower.includes("sedan") && replyLower.includes("ertiga") && replyLower.includes("innova"),
    "Must provide vehicle comparison information!");
  console.log("✓ PASSED: Correctly handled vehicle comparison without irrelevant customer support info:\n" + result.reply.substring(0, 180) + "...\n");
}

// Test Suite: 8 Mandatory User Tests
async function testMandatoryEightCases() {
  console.log("\n--- EXECUTING 8 MANDATORY SPECIFICATION TESTS ---");
  const handler = functionsModule.webchatwithzenera.run || functionsModule.webchatwithzenera;

  // TEST 1: "Compare outstation vehicles."
  console.log("\n[Test 1/8] 'Compare outstation vehicles.'");
  const res1 = await handler({
    auth: { uid: "test_user_cases" },
    data: { message: "Compare outstation vehicles." }
  });
  assert(!res1.reply.toLowerCase().includes("support@zeneratrips.com"), "Test 1 must not return support contact");
  assert(res1.reply.toLowerCase().includes("sedan") && res1.reply.toLowerCase().includes("innova"), "Test 1 must compare vehicles");
  console.log("✓ Test 1 Passed: Asks for journey details & compares vehicles");

  // TEST 2: "I am travelling from Bangalore to Goa with 5 passengers and 4 bags."
  console.log("\n[Test 2/8] 'I am travelling from Bangalore to Goa with 5 passengers and 4 bags.'");
  const res2 = await handler({
    auth: { uid: "test_user_cases" },
    data: { message: "I am travelling from Bangalore to Goa with 5 passengers and 4 bags." }
  });
  assert(res2.reply.toLowerCase().includes("innova crysta"), "Test 2 must recommend Innova Crysta for 5 pax + 4 large bags");
  assert(res2.reply.includes("₹19/km") || res2.reply.includes("19"), "Test 2 must include actual fleet rate");
  console.log("✓ Test 2 Passed: Recommended Innova Crysta using actual fleet data");

  // TEST 3: "Which vehicle has the largest luggage capacity?"
  console.log("\n[Test 3/8] 'Which vehicle has the largest luggage capacity?'");
  const res3 = await handler({
    auth: { uid: "test_user_cases" },
    data: { message: "Which vehicle has the largest luggage capacity?" }
  });
  assert(res3.reply.toLowerCase().includes("tempo traveller") || res3.reply.toLowerCase().includes("tt"), "Test 3 must identify Tempo Traveller as largest overall");
  assert(res3.reply.toLowerCase().includes("innova"), "Test 3 must mention Innova Crysta as largest among family cars");
  console.log("✓ Test 3 Passed: Accurately compared luggage capacities across fleet");

  // TEST 4: "Which is the cheapest vehicle for my trip?"
  console.log("\n[Test 4/8] 'Which is the cheapest vehicle for my trip?'");
  const res4 = await handler({
    auth: { uid: "test_user_cases" },
    data: { message: "Which is the cheapest vehicle for my trip?" }
  });
  assert(res4.reply.toLowerCase().includes("sedan") && (res4.reply.includes("₹17/km") || res4.reply.includes("17")), "Test 4 must specify Sedan at ₹17/km");
  console.log("✓ Test 4 Passed: Identified cheapest vehicle with actual pricing");

  // TEST 5: "How can I contact customer support?"
  console.log("\n[Test 5/8] 'How can I contact customer support?'");
  const res5 = await handler({
    auth: { uid: "test_user_cases" },
    data: { message: "How can I contact customer support?" }
  });
  assert(res5.reply.includes("9353739983"), "Test 5 must provide customer support phone number 9353739983");
  assert(res5.reply.includes("tel:9353739983"), "Test 5 must include click-to-call link tel:9353739983");
  assert(res5.reply.includes("https://wa.me/919353739983"), "Test 5 must include WhatsApp click-to-chat link");
  console.log("✓ Test 5 Passed: Provided official customer support contact details");

  // TEST 6: "Can I cancel my existing booking?"
  console.log("\n[Test 6/8] 'Can I cancel my existing booking?'");
  const res6 = await handler({
    auth: { uid: "test_user_cases" },
    data: { message: "Can I cancel my existing booking?" }
  });
  assert(res6.reply.toLowerCase().includes("my bookings") && res6.reply.toLowerCase().includes("cancel booking"), "Test 6 must provide cancellation steps");
  assert(res6.reply.includes("100%") || res6.reply.includes("refund"), "Test 6 must include 5-tier refund policy");
  console.log("✓ Test 6 Passed: Provided cancellation workflow and refund policy");

  // TEST 7: "Which one would you recommend?" (Multi-turn context continuity)
  console.log("\n[Test 7/8] 'Which one would you recommend?' (With Bangalore -> Goa, 5 pax, 4 bags in history)");
  const res7 = await handler({
    auth: { uid: "test_user_cases" },
    data: {
      message: "Which one would you recommend?",
      history: [
        { role: "user", content: "I want to travel from Bangalore to Goa." },
        { role: "assistant", content: "Great! How many passengers will be travelling?" },
        { role: "user", content: "5 people." },
        { role: "assistant", content: "And approximately how much luggage will you have?" },
        { role: "user", content: "4 large bags." }
      ]
    }
  });
  assert(res7.reply.toLowerCase().includes("innova crysta"), "Test 7 must retain context and recommend Innova Crysta for 5 pax + 4 bags");
  console.log("✓ Test 7 Passed: Successfully retained conversation context across turns and recommended Innova Crysta");

  // TEST 8: "Show me more comfortable vehicles."
  console.log("\n[Test 8/8] 'Show me more comfortable vehicles.'");
  const res8 = await handler({
    auth: { uid: "test_user_cases" },
    data: { message: "Show me more comfortable vehicles." }
  });
  assert(res8.reply.toLowerCase().includes("innova crysta") && res8.reply.toLowerCase().includes("captain"), "Test 8 must highlight Innova Crysta captain comfort");
  console.log("✓ Test 8 Passed: Compared comfortable vehicles highlighting executive features");
}

async function runAll() {
  try {
    await testUnauthenticated();
    await testEmptyMessage();
    await testOversizedMessage();
    await testInvalidPayloadType();
    await testKnowledgeFallbackAndHistory();
    await testCancellationPolicyInquiry();
    testMobileFunctionUntouched();
    await testReportedBugNoUnrelatedSupport();
    await testMandatoryEightCases();
    console.log("\n========================================================");
    console.log("🎉 ALL BACKEND LOGIC & SECURITY TESTS PASSED SUCCESSFULLY!");
    console.log("========================================================");
  } catch (e) {
    console.error("Test failure:", e);
    process.exit(1);
  }
}

runAll();
