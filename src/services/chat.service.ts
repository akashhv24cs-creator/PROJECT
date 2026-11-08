import { httpsCallable } from "firebase/functions";
import { functions } from "../config/firebase";
import { SendChatMessageParams, SendChatMessageResponse } from "../types/chat";
import {
  generateConciergeResponse,
} from "./zenaiIntelligence";

/**
 * Helper to safely generate a random UUID v4 in both secure and non-secure browser environments.
 */
function generateUUID(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `conv_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Sends a message to the Zenera AI Travel Assistant.
 *
 * Security: All AI generation happens server-side via the `webchatwithzenera` Cloud Function.
 * The Gemini API key is stored in Firebase Secret Manager / Cloud Function environment variables
 * and is NEVER accessible from the browser. This service does NOT fetch API keys from
 * Firestore or any client-accessible source.
 *
 * Fallback: If the Cloud Function is unavailable, the authoritative Zenera Knowledge
 * Concierge Engine (client-side rule-based) provides a response.
 */
export async function sendChatMessage(
  params: SendChatMessageParams
): Promise<SendChatMessageResponse> {
  const { message, conversationId, uid, history } = params;

  if (!message || !message.trim()) {
    throw new Error("Please enter a valid message.");
  }

  const activeConversationId = conversationId || generateUUID();

  // 1. Call Firebase Cloud Function `webchatwithzenera` (authoritative AI path)
  //    The Cloud Function reads the Gemini API key from process.env (Secret Manager)
  //    — the key is never sent to or accessible by the browser.
  const payload = {
    message: message.trim(),
    conversationId: activeConversationId,
    uid: uid || "anonymous",
    history: Array.isArray(history) ? history : [],
  };

  if (import.meta.env.DEV) {
    console.log("[AI CHAT] Calling Cloud Function webchatwithzenera...");
  }

  try {
    const chatCallable = httpsCallable<typeof payload, any>(
      functions,
      "webchatwithzenera"
    );

    const result = await chatCallable(payload);
    const data = result?.data;
    let replyText = "";
    let returnedConversationId = activeConversationId;

    if (data && typeof data.reply === "string") {
      replyText = data.reply;
      if (data.conversationId) returnedConversationId = data.conversationId;
    } else if (data && data.result && typeof data.result.reply === "string") {
      replyText = data.result.reply;
      if (data.result.conversationId) returnedConversationId = data.result.conversationId;
    } else if (typeof data === "string") {
      replyText = data;
    } else if (data && typeof data.result === "string") {
      replyText = data.result;
    }

    if (replyText && replyText.trim()) {
      return {
        reply: replyText.trim(),
        conversationId: returnedConversationId,
      };
    }
  } catch (error: any) {
    if (import.meta.env.DEV) {
      console.warn("[AI CHAT] webchatwithzenera Cloud Function notice:", error?.message);
    }
  }

  // 2. Authoritative Client-Side Zenera Knowledge Concierge Engine Fallback
  //    Used only when the Cloud Function is unavailable (network issues, cold start, etc.)
  if (import.meta.env.DEV) {
    console.log("[AI CHAT] Activating Zenera Knowledge Concierge Engine fallback...");
  }
  const fallbackReply = generateConciergeResponse(message, history || []);

  return {
    reply: fallbackReply,
    conversationId: activeConversationId,
  };
}
