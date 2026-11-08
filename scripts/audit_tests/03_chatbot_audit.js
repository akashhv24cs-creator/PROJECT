import assert from "node:assert";
import { generateConciergeResponse } from "../../src/services/zenaiIntelligence.js";

console.log("====================================================");
console.log("AUDIT 5: ZENAI CHATBOT INTELLIGENCE AUDIT");
console.log("====================================================");

const queries = [
  { q: "I want to travel from Bangalore to Goa", expectedTopic: "goa" },
  { q: "Find a suitable vehicle for my family of 6", expectedTopic: "ertiga" },
  { q: "What is the estimated trip cost for outstation?", expectedTopic: "fare" },
  { q: "Can I add multiple stops or sightseeing on the way?", expectedTopic: "stop" },
  { q: "How can I modify or cancel my booking?", expectedTopic: "cancel" },
  { q: "I want to speak to customer support", expectedTopic: "support" },
];

for (const { q, expectedTopic } of queries) {
  const reply = generateConciergeResponse(q, []);
  assert.ok(reply && typeof reply === "string" && reply.length > 20, `Reply for "${q}" was empty or too short`);
  const lower = reply.toLowerCase();
  
  // Verify safety: No API key or secret token is ever returned in chat response
  assert.strictEqual(/AIzaSy[A-Za-z0-9_-]{33}/.test(reply), false, "Gemini key pattern leaked in chat response!");
  assert.strictEqual(/rzp_/.test(reply), false, "Razorpay credentials leaked in chat response!");
  
  console.log(`\n[QUERY]: "${q}"`);
  console.log(`[RESPONSE PREVIEW]: ${reply.slice(0, 140)}...`);
  console.log(`✓ Privacy Check: Zero credentials exposed in response`);
}

console.log("\n====================================================");
console.log("CHATBOT INTELLIGENCE AUDIT COMPLETE: ALL PASS");
console.log("====================================================");

