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

async function runAll() {
  try {
    await testUnauthenticated();
    await testEmptyMessage();
    await testOversizedMessage();
    await testInvalidPayloadType();
    await testKnowledgeFallbackAndHistory();
    await testCancellationPolicyInquiry();
    testMobileFunctionUntouched();
    console.log("\n========================================================");
    console.log("🎉 ALL BACKEND LOGIC & SECURITY TESTS PASSED SUCCESSFULLY!");
    console.log("========================================================");
  } catch (e) {
    console.error("Test failure:", e);
    process.exit(1);
  }
}

runAll();
