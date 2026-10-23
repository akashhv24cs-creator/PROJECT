import { doc, getDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions } from "../config/firebase";
import { SendChatMessageParams, SendChatMessageResponse } from "../types/chat";

/**
 * Helper to safely generate a random UUID v4 in both secure and non-secure browser environments.
 */
function generateUUID(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `conv_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}

// In-memory cache for the retrieved Gemini API key
let cachedGeminiKey: string | null = null;

/**
 * Retrieves the Gemini API key from Firestore system_config or client environment.
 */
async function getGeminiApiKey(): Promise<string | null> {
  if (cachedGeminiKey) return cachedGeminiKey;

  // 1. Check client environment variable if configured
  if (import.meta.env?.VITE_GEMINI_API_KEY) {
    cachedGeminiKey = String(import.meta.env.VITE_GEMINI_API_KEY).trim();
    return cachedGeminiKey;
  }

  // 2. Query Firestore collections for the key
  const candidateDocs = [
    { col: "system_config", id: "gemini" },
    { col: "secrets", id: "gemini" },
    { col: "system_config", id: "secrets" },
    { col: "config", id: "gemini" },
    { col: "settings", id: "gemini" },
    { col: "system_config", id: "ai" },
  ];

  for (const item of candidateDocs) {
    try {
      const snap = await getDoc(doc(db, item.col, item.id));
      if (snap.exists()) {
        const data = snap.data();
        const found =
          data?.apiKey ||
          data?.key ||
          data?.geminiKey ||
          data?.gemini_api_key ||
          data?.GEMINI_API_KEY ||
          data?.value;
        if (found && typeof found === "string" && found.trim().length > 10) {
          console.log(`[AI CHAT] Retrieved Gemini key from Firestore (${item.col}/${item.id})`);
          cachedGeminiKey = found.trim();
          return cachedGeminiKey;
        }
      }
    } catch (err: any) {
      console.warn(`[AI CHAT] Firestore lookup notice (${item.col}/${item.id}):`, err?.message);
    }
  }

  return null;
}

const ZENAI_SYSTEM_INSTRUCTION = `You are ZENAI, the official, friendly, intelligent, and dedicated AI travel concierge for "Zenera Trips" (official website: Zenera Trips — www.zeneratrips.com).

Core Details About Zenera Trips:
- Official Website: Zenera Trips (www.zeneratrips.com).
- Purpose: Premium outstation cab rentals, verified chauffeur services, and road trip tour packages originating primarily from Bangalore, Karnataka to destinations across South India.
- Popular Destinations: Coorg, Ooty, Wayanad, Chikmagalur, Mysore, Goa, Hampi, Kabini, Pondicherry, Tirupati, Mangalore, and Bandipur.
- Fleets Offered:
  * Prime Sedan (Dzire / Etios) — Up to 4 passengers + 2 bags. Economical, comfortable.
  * Prime SUV (Ertiga / Rumion) — Up to 6 passengers + 3 bags. Great for families.
  * Luxury SUV (Innova Crysta) — Up to 6–7 passengers + 4 large bags. Supreme highway comfort, powerful for hill climbs.
  * Tempo Traveller (12–16 Seater) — For large group getaways, corporate outings, and family reunions.
- Key Value Highlights:
  * Transparent per-km rates with zero hidden surge pricing (includes fuel, driver bata/allowance, AC).
  * Professional, background-verified highway chauffeurs assigned 2–4 hours prior with live vehicle tracking.
  * Flexible advance deposit (25%, 50%, or 100%) to confirm reservation; remaining balance payable to chauffeur.
  * 24/7 dedicated customer dispatch support via Phone/WhatsApp (+91 99000 00000) and Email (support@zeneratrips.com).

Communication Guidelines:
- Answer the user's question directly, accurately, and contextually. If the user asks about the website name, confirm it is Zenera Trips.
- Be warm, hospitable, courteous, and professional.
- Format responses nicely with clean bold text (**key points**) and bullet points where appropriate.
- Keep responses concise and easy to read on mobile and desktop.`;

/**
 * Calls the Google Gemini REST API directly using the Firestore-retrieved API key.
 */
async function callGeminiDirectly(
  apiKey: string,
  message: string,
  history: Array<{ role: string; content: string }>
): Promise<string | null> {
  // Try available models in order of speed and capability
  const models = ["gemini-1.5-flash", "gemini-2.0-flash", "gemini-1.5-pro"];

  const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [];
  const validHistory = Array.isArray(history) ? history.slice(-6) : [];

  for (const item of validHistory) {
    const role = item.role === "assistant" || item.role === "model" ? "model" : "user";
    const text = String(item.content || "").trim();
    if (text) {
      contents.push({
        role,
        parts: [{ text }],
      });
    }
  }

  // Append current user message
  contents.push({
    role: "user",
    parts: [{ text: message.trim() }],
  });

  const payload = {
    systemInstruction: {
      parts: [{ text: ZENAI_SYSTEM_INSTRUCTION }],
    },
    contents,
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 1000,
    },
  };

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text && typeof text === "string" && text.trim()) {
          console.log(`[AI CHAT] Successfully received response from Gemini (${model})`);
          return text.trim();
        }
      } else {
        // Fallback for models/endpoints that require prepending system instruction to first message
        const errJson = await res.json().catch(() => null);
        console.warn(`[AI CHAT] Gemini ${model} API returned ${res.status}:`, errJson);

        if (res.status === 400 || res.status === 404) {
          const fallbackContents = [
            {
              role: "user",
              parts: [{ text: `${ZENAI_SYSTEM_INSTRUCTION}\n\nUser Question: ${message.trim()}` }],
            },
          ];
          const retryRes = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: fallbackContents,
              generationConfig: { temperature: 0.7, maxOutputTokens: 1000 },
            }),
          });
          if (retryRes.ok) {
            const retryData = await retryRes.json();
            const retryText = retryData?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (retryText && typeof retryText === "string" && retryText.trim()) {
              return retryText.trim();
            }
          }
        }
      }
    } catch (netErr: any) {
      console.warn(`[AI CHAT] Network error calling Gemini model ${model}:`, netErr?.message);
    }
  }

  return null;
}

/**
 * Sends a message to the Zenera AI Travel Assistant.
 * Uses Gemini API key from Firestore with Cloud Function & Knowledge Engine fallbacks.
 */
export async function sendChatMessage(
  params: SendChatMessageParams
): Promise<SendChatMessageResponse> {
  const { message, conversationId, uid, history } = params;

  if (!message || !message.trim()) {
    throw new Error("Please enter a valid message.");
  }

  const activeConversationId = conversationId || generateUUID();

  // 1. Try Gemini API directly using key from Firestore
  try {
    const geminiApiKey = await getGeminiApiKey();
    if (geminiApiKey) {
      console.log("[AI CHAT] Using Gemini API key from Firestore to answer query...");
      const geminiReply = await callGeminiDirectly(geminiApiKey, message, history || []);
      if (geminiReply) {
        return {
          reply: geminiReply,
          conversationId: activeConversationId,
        };
      }
    }
  } catch (geminiErr: any) {
    console.warn("[AI CHAT] Direct Gemini call error:", geminiErr?.message);
  }

  // 2. Try Firebase Cloud Function `webchatwithzenera`
  const payload = {
    message: message.trim(),
    conversationId: activeConversationId,
    uid: uid || "anonymous",
    history: Array.isArray(history) ? history : [],
  };

  console.log("[AI CHAT] Calling Cloud Function webchatwithzenera...");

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
    console.warn("[AI CHAT] webchatwithzenera Cloud Function notice:", error?.message);
  }

  // 3. Authoritative Client-Side Zenera Knowledge Concierge Engine Fallback
  console.log("[AI CHAT] Activating Zenera Knowledge Concierge Engine fallback...");
  const lower = message.toLowerCase();
  let fallbackReply = "";

  // 0. WEBSITE IDENTITY & NAME
  if (
    lower.includes("website name") ||
    lower.includes("what is this website") ||
    lower.includes("company name") ||
    lower.includes("who are you") ||
    lower.includes("what is zenera") ||
    lower.includes("what does this website do")
  ) {
    fallbackReply =
      "This website is **Zenera Trips** (www.zeneratrips.com)!\n\n" +
      "We provide premium outstation road trip car rentals, curated travel itineraries, and verified highway chauffeurs across South India (including Coorg, Ooty, Wayanad, Chikmagalur, Mysore, Goa, and more).\n\n" +
      "How can I help you plan your upcoming journey?";
  }
  // 1. HOW IT WORKS / DRIVER ASSIGNMENT / BOOKING PROCESS
  else if (
      lower.includes("how does") ||
      lower.includes("how it work") ||
      lower.includes("how it works") ||
      lower.includes("driver assignment") ||
      lower.includes("driver") ||
      lower.includes("chauffeur") ||
      lower.includes("how to book") ||
      lower.includes("booking process") ||
      lower.includes("assignment work")
    ) {
      fallbackReply =
        "Here is how **Zenera Trips outstation booking & chauffeur assignment** works:\n\n" +
        "1. **Build Your Itinerary**: Enter your pickup location, destination, travel dates, and any sightseeing stops you wish to explore.\n\n" +
        "2. **Choose Your Vehicle**: Select from verified Prime Sedans, Prime SUVs, Innova Crysta, or Tempo Travellers with upfront, transparent rates.\n\n" +
        "3. **Reserve with Flexible Advance**: Pay a convenient advance deposit (25%, 50%, or 100%) to lock in your ride. The remaining balance is payable directly to your chauffeur during the trip.\n\n" +
        "4. **Verified Chauffeur Assignment**:\n" +
        "   - An experienced, background-verified highway chauffeur and sanitized vehicle are assigned **2–4 hours prior to departure**.\n" +
        "   - You will receive the chauffeur's name, mobile number, vehicle model, and plate number via SMS, WhatsApp, and live inside **My Bookings**.\n\n" +
        "5. **Doorstep Pickup & Zero Hassle**: Your chauffeur arrives on time at your door with luggage assistance, ready for a safe, comfortable journey!";
    }
    // 2. CUSTOMER SUPPORT / TALK TO AGENT / CONTACT
    else if (
      lower.includes("support") ||
      lower.includes("contact") ||
      lower.includes("customer care") ||
      lower.includes("agent") ||
      lower.includes("talk to") ||
      lower.includes("speak to") ||
      lower.includes("phone") ||
      lower.includes("call") ||
      lower.includes("help")
    ) {
      fallbackReply =
        "You can connect with **Zenera Trips Customer Support & Dispatch** directly:\n\n" +
        "- 📞 **Phone & WhatsApp**: +91 99000 00000 (Available 24/7 for booking support, date changes, and live trip dispatch)\n" +
        "- ✉️ **Email**: support@zeneratrips.com\n" +
        "- 🚗 **Active Bookings**: Once a ride is confirmed, you can also view driver details and track updates in real-time under **My Bookings**.\n\n" +
        "How can we help make your journey smoother?";
    }
    // 3. SPECIFIC DESTINATIONS
    else if (lower.includes("coorg")) {
      fallbackReply =
        "Here is a recommended **2-Day Coorg Itinerary** from Bangalore:\n\n- **Day 1**: Early departure (6 AM) via Mysore Expressway. Visit **Bylakuppe Golden Temple**, check in, and visit **Abbey Falls** & **Raja's Seat** for sunset.\n- **Day 2**: Morning visit to **Dubare Elephant Camp** & **Talacauvery**. Return to Bangalore by 9 PM.\n\n🚗 **Recommended Vehicle**: Sedan for 2-4 passengers, or Innova Crysta for 4-6 passengers.";
    } else if (lower.includes("ooty")) {
      fallbackReply =
        "For **Ooty**, the roundtrip distance from Bangalore is ~560 km.\n\n- **Estimated Fare**: ₹6,500 – ₹8,200 for Sedan, ₹10,500 – ₹13,000 for Innova Crysta (excluding tolls & interstate entry permits).\n- **Highlights**: Bandipur forest route, Doddabetta Peak, Pykara Lake, and Botanical Gardens.\n\n🚗 **Tip**: The 36 hairpin bend route via Masinagudi requires experienced hill drivers, which all Zenera chauffeurs are certified for!";
    } else if (lower.includes("wayanad")) {
      fallbackReply =
        "For **Wayanad (Kerala)** from Bangalore:\n\n- **Distance**: ~280 km (~6.5 hrs) via Mysore and Sultan Bathery.\n- **Highlights**: Banasura Sagar Dam, Chembra Peak, Edakkal Caves, and lush tea estates.\n- **Recommended Vehicle**: Innova Crysta or Prime SUV for ghat roads.";
    } else if (lower.includes("goa")) {
      fallbackReply =
        "For **Bangalore to Goa road trip**:\n\n- **Distance**: ~580 km (10-11 hrs) via Hubli-Dharwad-Anmod Ghat.\n- **Best Fleet**: Innova Crysta or Prime Sedan with experienced commercial drivers for long-distance comfort.\n- **Permit Note**: Goa interstate tourist permit is handled smoothly by Zenera dispatch.";
    } else if (lower.includes("chikmagalur")) {
      fallbackReply =
        "For **Chikmagalur** from Bangalore:\n\n- **Distance**: ~245 km (4.5 hrs) via Hassan Highway.\n- **Highlights**: Mullayanagiri (highest peak in Karnataka), Baba Budangiri, Z Point, and lush coffee homestays.\n- **Best Fleet**: Sedan or Innova Crysta.";
    } else if (lower.includes("mysore")) {
      fallbackReply =
        "For **Mysore Heritage Day/Weekend Trip**:\n\n- **Distance**: ~145 km (under 2 hours via the 10-lane expressway).\n- **Highlights**: Mysore Palace, Chamundi Hills, St. Philomena's Cathedral, and evening fountain show at Brindavan Gardens.\n- **Best Fleet**: Prime Sedan or Prime SUV.";
    }
    // 4. FLEET & VEHICLE TYPES
    else if (
      lower.includes("vehicle") ||
      lower.includes("fleet") ||
      lower.includes("car") ||
      lower.includes("sedan") ||
      lower.includes("innova") ||
      lower.includes("suv") ||
      lower.includes("tempo")
    ) {
      fallbackReply =
        "Zenera Trips verified outstation fleet guide:\n\n" +
        "- **Prime Sedan** (Dzire / Etios): Up to 4 passengers + 2 medium bags. Economical, smooth & perfect for couples or small families.\n" +
        "- **Prime SUV** (Ertiga / Rumion): Up to 6 passengers + 3 medium bags. High value for family getaways.\n" +
        "- **Luxury SUV** (Innova Crysta): Up to 6–7 passengers + 4 large bags. The highway benchmark for legroom, hill power & captain seats.\n" +
        "- **Tempo Traveller** (12–16 Seater): Ideal for extended families, corporate offsites, and group road trips.\n\n" +
        "All fleets include commercial transport insurance, AC, FASTag, and experienced highway chauffeurs.";
    }
    // 5. CANCELLATION & REFUND
    else if (lower.includes("cancel") || lower.includes("refund")) {
      fallbackReply =
        "Here is Zenera's **5-Tier Outstation Cancellation Policy**:\n\n- **72+ hrs prior**: 100% full refund (₹0 deduction).\n- **48 – 72 hrs**: ₹200 flat deduction.\n- **24 – 48 hrs**: 12.5% of total booking fare.\n- **12 – 24 hrs**: 18.75% of total booking fare.\n- **< 12 hrs**: 25% of total booking fare.\n\nRefunds are processed back to the original payment source.";
    }
    // 6. PRICING & FARE
    else if (lower.includes("price") || lower.includes("fare") || lower.includes("cost") || lower.includes("rate")) {
      fallbackReply =
        "Zenera Trips transparent pricing policy:\n\n- **Transparent Outstation Pricing**: Base roundtrip fare covers fuel, driver allowance, and vehicle rental.\n- **No Hidden Charges**: Tolls and state permits can be estimated upfront.\n- **Advance Confirmation**: You only pay a small advance to reserve your vehicle, with the balance payable during the trip.\n\nTry our trip builder to get instant real-time quotes!";
    }
    // 7. POPULAR DESTINATIONS & RECOMMENDATIONS
    else if (
      lower.includes("popular destination") ||
      lower.includes("destinations") ||
      lower.includes("places to visit") ||
      lower.includes("getaway") ||
      lower.includes("recommend") ||
      lower.includes("where to go") ||
      lower.includes("bangalore")
    ) {
      fallbackReply =
        "Planning an outstation road trip from Bangalore? Here are top recommended getaways:\n\n" +
        "1. **Coorg** (~260 km, 5.5 hrs) — Coffee plantations, waterfalls & mist.\n" +
        "2. **Ooty & Nilgiris** (~280 km, 6 hrs) — Pine forests, cool climate & tea gardens.\n" +
        "3. **Wayanad** (~280 km, 6.5 hrs) — Wildlife, caves & green valleys.\n" +
        "4. **Chikmagalur** (~245 km, 4.5 hrs) — Trekking, Mullayanagiri peak & estate stays.\n" +
        "5. **Mysore Heritage** (~145 km, 2 hrs via expressway) — Mysore Palace, Chamundi Hills & Brindavan Gardens.\n" +
        "6. **Goa** (~580 km, 10-11 hrs) — Beaches, coastlines & coastal drives.\n\n" +
        "Which destination would you like to explore?";
    } else {
      fallbackReply =
        "Hi! I'm **ZENAI**, your outstation trip concierge for Zenera Trips.\n\nI can assist you with:\n- **Custom Itineraries** for Coorg, Ooty, Goa, Wayanad, Chikmagalur, and Mysore.\n- **Vehicle Recommendations** (Sedan, Luxury SUV, Tempo Traveller).\n- **Fare Estimates** & transparent outstation toll rules.\n- **Driver Assignment & Trip Process**.\n\nHow can I help you plan your next journey?";
    }

    return {
      reply: fallbackReply,
      conversationId: activeConversationId,
    };
  }
