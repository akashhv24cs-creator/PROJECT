import React, { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useZenAI } from "../../context/ZenAIContext";
import { useAuth } from "../../hooks/useAuth";
import ZenAIAvatar from "./ZenAIAvatar";

/**
 * Rich message formatter for AI output.
 * Renders bold headers, bullet lists, numbered steps, clickable links, and clean spacing.
 */
function FormatAIMessage({ content, onLinkClick }: { content: string; onLinkClick?: () => void }) {
  if (!content) return null;

  const paragraphs = content.split(/\n\n+/);

  return (
    <div className="space-y-2.5 text-xs sm:text-[13px] leading-relaxed font-sans text-charcoal dark:text-slate-100">
      {paragraphs.map((p, pIdx) => {
        const lines = p.split("\n");
        return (
          <div key={pIdx} className="space-y-1.5">
            {lines.map((line, lIdx) => {
              const trimmed = line.trim();

              // Parse bold tokens **text** and markdown links [label](url)
              const parts = line.split(/(\*\*.*?\*\*|\[.*?\]\(.*?\))/g);
              const formattedLine = parts.map((part, idx) => {
                if (part.startsWith("**") && part.endsWith("**")) {
                  return (
                    <strong key={idx} className="font-extrabold text-charcoal dark:text-white">
                      {part.slice(2, -2)}
                    </strong>
                  );
                }

                // Check markdown link [label](url)
                const linkMatch = part.match(/^\[(.*?)\]\((.*?)\)$/);
                if (linkMatch) {
                  const label = linkMatch[1];
                  const url = linkMatch[2];
                  const isInternal = url.startsWith("/");

                  if (isInternal) {
                    return (
                      <Link
                        key={idx}
                        to={url}
                        onClick={onLinkClick}
                        className="text-orange font-semibold underline underline-offset-2 hover:text-orangeLight transition-colors"
                      >
                        {label}
                      </Link>
                    );
                  }

                  const isTel = url.startsWith("tel:");
                  return (
                    <a
                      key={idx}
                      href={url}
                      target={isTel ? undefined : "_blank"}
                      rel={isTel ? undefined : "noopener noreferrer"}
                      className="text-orange font-semibold underline underline-offset-2 hover:text-orangeLight transition-colors"
                    >
                      {label}
                    </a>
                  );
                }

                return part;
              });

              // Check if bullet point (- or *)
              if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange shrink-0 mt-1.5" />
                    <span className="text-slate-700 dark:text-slate-200">{formattedLine}</span>
                  </div>
                );
              }

              // Check if numbered list (e.g. 1. or 2.)
              const numberMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
              if (numberMatch) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-1.5">
                    <span className="w-4 h-4 rounded-full bg-orange/15 text-orange font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                      {numberMatch[1]}
                    </span>
                    <span className="text-slate-700 dark:text-slate-200">{formattedLine}</span>
                  </div>
                );
              }

              return (
                <p key={lIdx} className="text-slate-700 dark:text-slate-200">
                  {formattedLine}
                </p>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

// 4 Standard Quick Suggestion Chips (Requirement 7)
const QUICK_SUGGESTIONS = [
  {
    label: "Popular Destinations",
    query: "What are the most popular outstation destinations from Bangalore?",
    icon: (
      <svg className="w-3.5 h-3.5 text-navy dark:text-slate-300 group-hover:text-orange transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    label: "Vehicle Types",
    query: "What vehicle types and fleets are available for outstation trips?",
    icon: (
      <svg className="w-3.5 h-3.5 text-navy dark:text-slate-300 group-hover:text-orange transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h2" />
      </svg>
    ),
  },
  {
    label: "How It Works",
    query: "How does Zenera Trips outstation booking and driver assignment work?",
    icon: (
      <svg className="w-3.5 h-3.5 text-navy dark:text-slate-300 group-hover:text-orange transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    label: "Talk to Support",
    query: "How can I contact Zenera Trips customer support or speak to an agent?",
    icon: (
      <svg className="w-3.5 h-3.5 text-navy dark:text-slate-300 group-hover:text-orange transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z" />
      </svg>
    ),
  },
];

export default function ZenAIChatWidget() {
  const {
    isOpen,
    toggleChat,
    closeChat,
    messages,
    input,
    setInput,
    isTyping,
    errorMsg,
    lastFailedMessage,
    sendMessage,
    resetChat,
    retryLastMessage,
    avatarState,
    setAvatarState,
  } = useZenAI();

  const { currentUser } = useAuth();
  const location = useLocation();
  const [isMinimized, setIsMinimized] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const userScrolledUpRef = useRef(false);

  // Auto-scroll to latest message unless user scrolled up to read older messages
  const handleScroll = () => {
    if (!scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 140;
    userScrolledUpRef.current = !isNearBottom;
  };

  useEffect(() => {
    if (isOpen && !isMinimized && !userScrolledUpRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isTyping, isOpen, isMinimized]);

  // Reset scroll lock when starting fresh
  useEffect(() => {
    userScrolledUpRef.current = false;
  }, [isOpen]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isTyping && input.trim()) {
        sendMessage();
      }
    }
  };

  const handleActionCardClick = (query: string) => {
    if (isTyping) return;
    sendMessage(query);
  };

  const handleSuggestionClick = (query: string) => {
    if (isTyping) return;
    sendMessage(query);
  };

  const handleInputFocus = () => {
    if (avatarState === "idle") {
      setAvatarState("listening");
    }
  };

  const handleInputBlur = () => {
    if (avatarState === "listening") {
      setAvatarState("idle");
    }
  };

  const handleNewChat = () => {
    resetChat();
    userScrolledUpRef.current = false;
  };

  const handleMinimize = () => {
    setIsMinimized((prev) => !prev);
  };

  const formatMessageTime = (date: Date) => {
    try {
      return new Date(date).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "";
    }
  };

  return (
    <div className="font-sans">
      {/* ========================================================
          1. CHATBOT FLOATING WINDOW (Desktop: ~850-900px, Mobile: Full)
         ======================================================== */}
      <AnimatePresence>
        {isOpen && !isMinimized && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 sm:inset-auto sm:bottom-6 sm:right-6 z-[60] w-full sm:w-[680px] md:w-[780px] lg:w-[860px] xl:w-[880px] sm:max-w-[calc(100vw-32px)] h-[100dvh] sm:h-[88vh] sm:max-h-[850px] sm:min-h-[520px] flex flex-col bg-white dark:bg-[#0B1526] sm:rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-[0_20px_50px_rgba(15,23,42,0.18)] dark:shadow-[0_25px_60px_rgba(0,0,0,0.7)] overflow-hidden transition-colors duration-200"
          >
            {/* ====================================================
                A. PROFESSIONAL DARK NAVY HEADER (Requirement 3)
               ==================================================== */}
            <div className="bg-[#0B1526] border-b border-[#1E2E42] px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between text-white shrink-0">
              {/* Left: Branding & Status */}
              <div className="flex items-center gap-3">
                {/* AI Assistant Avatar (No circles) */}
                <div className="w-12 h-12 sm:w-13 sm:h-13 flex items-center justify-center shrink-0">
                  <ZenAIAvatar size="md" state={avatarState} />
                </div>

                <div className="flex flex-col text-left">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-base sm:text-lg text-white tracking-tight leading-none">
                      ZENAI
                    </span>
                    <span className="text-white/40 text-xs hidden sm:inline">·</span>
                    <span className="text-xs font-semibold text-slate-300 hidden sm:inline">
                      Zenera Trips
                    </span>
                  </div>

                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[11px] sm:text-xs text-slate-300 font-medium leading-none">
                      AI Travel Assistant
                    </span>
                    <span className="text-white/30 text-[10px]">•</span>
                    {/* Soft Green Online Indicator & Status */}
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-200 font-medium">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="hidden xs:inline text-emerald-400">Always here to help</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Header Action Controls */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                {/* New Chat Button */}
                <button
                  type="button"
                  onClick={handleNewChat}
                  title="Start new conversation"
                  aria-label="Start new conversation"
                  className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 hover:border-orange/60 text-white hover:text-orange text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <svg className="w-3.5 h-3.5 text-orange" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                  </svg>
                  <span className="hidden sm:inline">New Chat</span>
                </button>

                {/* Minimize Button */}
                <button
                  type="button"
                  onClick={handleMinimize}
                  title="Minimize chat"
                  aria-label="Minimize chat"
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 13H5" />
                  </svg>
                </button>

                {/* Close Button */}
                <button
                  type="button"
                  onClick={closeChat}
                  title="Close chat"
                  aria-label="Close chat"
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-rose-500/25 hover:border-rose-500/40 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* ====================================================
                B. CONVERSATION AREA (Scrollable, Requirement 4, 5, 6)
               ==================================================== */}
            <div
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5 bg-white dark:bg-[#0B1526]"
            >
              {messages.map((msg, index) => {
                const isUser = msg.role === "user";
                const isWelcomeMessage = msg.id === "welcome_initial" || (!isUser && index === 0);

                return (
                  <div key={msg.id} className="space-y-4">
                    {/* Message Bubble Item */}
                    <div className={`flex ${isUser ? "justify-end" : "justify-start"} items-start gap-2.5 sm:gap-3`}>
                      {/* AI Avatar for Assistant Messages */}
                      {!isUser && (
                        <div className="shrink-0 mt-0.5">
                          <ZenAIAvatar
                            state={index === messages.length - 1 ? avatarState : "idle"}
                            size="sm"
                          />
                        </div>
                      )}

                      {/* Message Content Container */}
                      <div
                        className={`max-w-[88%] sm:max-w-[78%] px-4 sm:px-5 py-3.5 rounded-2xl text-xs sm:text-[13px] leading-relaxed ${
                          isUser
                            ? "bg-orange text-white rounded-tr-sm shadow-sm"
                            : msg.isError
                            ? "bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800/60 rounded-tl-sm shadow-xs"
                            : "bg-[#F8FAFC] dark:bg-[#132238] text-charcoal dark:text-slate-100 border border-[#E2E8F0] dark:border-[#1E2E42] rounded-tl-sm shadow-xs"
                        }`}
                      >
                        {isUser ? (
                          <p className="whitespace-pre-wrap leading-relaxed text-white font-medium">
                            {msg.content}
                          </p>
                        ) : (
                          <div>
                            <FormatAIMessage content={msg.content} onLinkClick={closeChat} />

                            {/* If unauthenticated or prompt requires login, show clean login CTA button */}
                            {(!currentUser?.uid || msg.content.toLowerCase().includes("please sign in")) && (
                              <div className="mt-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between gap-3 flex-wrap">
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Access quotes, chauffeur notes, and trips:
                                </span>
                                <Link
                                  to="/login"
                                  onClick={closeChat}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange hover:bg-orangeLight text-white font-bold text-xs transition-colors shadow-sm"
                                >
                                  <span>Sign In</span>
                                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                                  </svg>
                                </Link>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Timestamp & Discreet Delivery Indicator */}
                        <div
                          className={`text-[10px] mt-2 font-mono flex items-center gap-1 justify-end ${
                            isUser ? "text-white/80" : "text-slate-400 dark:text-slate-500"
                          }`}
                        >
                          <span>{formatMessageTime(msg.timestamp)}</span>
                          {isUser && (
                            /* Double checkmark delivery indicator */
                            <svg className="w-3 h-3 text-white/90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7m-7 6l2 2 6-6" />
                            </svg>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* ================================================
                        QUICK ACTION CARDS (Requirement 6)
                        Displayed right below the initial welcome message
                       ================================================ */}
                    {isWelcomeMessage && (
                      <div className="pl-11 sm:pl-12 pt-1 pb-2">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {/* CARD 1: Plan an Outstation Trip */}
                          <button
                            type="button"
                            onClick={() =>
                              handleActionCardClick(
                                "Help me plan an outstation trip. I want to choose destinations, dates, and get an instant quote."
                              )
                            }
                            className="bg-white dark:bg-[#132238] border border-[#E2E8F0] dark:border-[#1E2E42] hover:border-orange/50 dark:hover:border-orange/50 p-4 rounded-xl shadow-xs hover:shadow-md transition-all text-left flex items-center justify-between gap-3 group cursor-pointer"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-orange/10 text-orange flex items-center justify-center shrink-0 mt-0.5">
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-bold text-xs sm:text-sm text-charcoal dark:text-white group-hover:text-orange transition-colors truncate">
                                  Plan an Outstation Trip
                                </h4>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                                  Choose destinations, dates, and get a quote.
                                </p>
                              </div>
                            </div>
                            <svg className="w-4 h-4 text-slate-400 group-hover:text-orange group-hover:translate-x-1 transition-all shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                            </svg>
                          </button>

                          {/* CARD 2: Compare Vehicles */}
                          <button
                            type="button"
                            onClick={() =>
                              handleActionCardClick(
                                "Compare outstation vehicles. Help me find the right vehicle for my journey and luggage."
                              )
                            }
                            className="bg-white dark:bg-[#132238] border border-[#E2E8F0] dark:border-[#1E2E42] hover:border-orange/50 dark:hover:border-orange/50 p-4 rounded-xl shadow-xs hover:shadow-md transition-all text-left flex items-center justify-between gap-3 group cursor-pointer"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-orange/10 text-orange flex items-center justify-center shrink-0 mt-0.5">
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h2" />
                                </svg>
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-bold text-xs sm:text-sm text-charcoal dark:text-white group-hover:text-orange transition-colors truncate">
                                  Compare Vehicles
                                </h4>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                                  Find the right vehicle for your journey.
                                </p>
                              </div>
                            </div>
                            <svg className="w-4 h-4 text-slate-400 group-hover:text-orange group-hover:translate-x-1 transition-all shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                            </svg>
                          </button>

                          {/* CARD 3: Check Bookings */}
                          <button
                            type="button"
                            onClick={() =>
                              handleActionCardClick(
                                currentUser?.uid
                                  ? "Check my bookings. Please show and explain my existing outstation trips."
                                  : "How do I check my bookings and trips?"
                              )
                            }
                            className="bg-white dark:bg-[#132238] border border-[#E2E8F0] dark:border-[#1E2E42] hover:border-orange/50 dark:hover:border-orange/50 p-4 rounded-xl shadow-xs hover:shadow-md transition-all text-left flex items-center justify-between gap-3 group cursor-pointer"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-orange/10 text-orange flex items-center justify-center shrink-0 mt-0.5">
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                              </div>
                              <div className="min-w-0">
                                <h4 className="font-bold text-xs sm:text-sm text-charcoal dark:text-white group-hover:text-orange transition-colors truncate">
                                  Check Bookings
                                </h4>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                                  View and manage your existing trips.
                                </p>
                              </div>
                            </div>
                            <svg className="w-4 h-4 text-slate-400 group-hover:text-orange group-hover:translate-x-1 transition-all shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Typing State with AI Avatar */}
              {isTyping && (
                <div className="flex justify-start items-center gap-3">
                  <ZenAIAvatar state="thinking" size="sm" />
                  <div className="px-4 py-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#132238] border border-[#E2E8F0] dark:border-[#1E2E42] rounded-tl-sm flex items-center gap-2.5 shadow-xs">
                    <span className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-orange animate-bounce" />
                      <span className="w-1.5 h-1.5 rounded-full bg-orange animate-bounce [animation-delay:0.18s]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-orange animate-bounce [animation-delay:0.36s]" />
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                      ZENAI is generating a response...
                    </span>
                  </div>
                </div>
              )}

              {/* Error & Retry Banner */}
              {errorMsg && lastFailedMessage && !isTyping && (
                <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-center space-y-2">
                  <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">{errorMsg}</p>
                  <button
                    type="button"
                    onClick={retryLastMessage}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition-colors cursor-pointer shadow-xs"
                  >
                    Retry Message
                  </button>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* ====================================================
                QUICK SUGGESTION CHIPS (Requirement 7)
                Horizontal row of compact suggestion chips
               ==================================================== */}
            <div className="px-4 sm:px-6 py-2.5 border-t border-[#E2E8F0] dark:border-[#1E2E42] bg-[#F8FAFC]/90 dark:bg-[#07111F]/90 shrink-0">
              <div className="flex items-center gap-2 overflow-x-auto scrollbar-none py-0.5">
                {QUICK_SUGGESTIONS.map((sug, sIdx) => (
                  <button
                    key={sIdx}
                    type="button"
                    disabled={isTyping}
                    onClick={() => handleSuggestionClick(sug.query)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white dark:bg-[#132238] border border-[#E2E8F0] dark:border-[#1E2E42] hover:border-orange hover:bg-orange/5 text-charcoal dark:text-slate-200 hover:text-orange whitespace-nowrap transition-all cursor-pointer shrink-0 shadow-xs disabled:opacity-50 group"
                  >
                    {sug.icon}
                    <span>{sug.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* ====================================================
                C. CHAT INPUT AREA (Composer, Requirement 8)
                Fixed at bottom, rounded rectangle, send button
               ==================================================== */}
            <div className="p-3.5 sm:p-4 border-t border-[#E2E8F0] dark:border-[#1E2E42] bg-white dark:bg-[#0B1526] shrink-0">
              <div className="flex items-center gap-2 bg-[#F8FAFC] dark:bg-[#132238] border border-[#E2E8F0] dark:border-[#1E2E42] rounded-xl sm:rounded-2xl p-1.5 sm:p-2 focus-within:border-orange focus-within:ring-2 focus-within:ring-orange/15 transition-all shadow-xs">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onFocus={handleInputFocus}
                  onBlur={handleInputBlur}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about destinations, vehicles, or bookings..."
                  rows={1}
                  disabled={isTyping}
                  className="flex-1 bg-transparent px-3 py-1.5 text-xs sm:text-sm text-charcoal dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none resize-none disabled:opacity-50 max-h-24 leading-normal"
                />

                {/* Send Button with Zenera Orange Background */}
                <button
                  type="button"
                  onClick={() => sendMessage()}
                  disabled={!input.trim() || isTyping}
                  aria-label="Send message to ZENAI"
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl font-bold transition-all duration-200 cursor-pointer flex items-center justify-center shrink-0 ${
                    input.trim() && !isTyping
                      ? "bg-orange hover:bg-orangeLight text-white shadow-sm hover:scale-105 active:scale-95"
                      : "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed"
                  }`}
                >
                  {isTyping ? (
                    <svg className="w-4 h-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                    </svg>
                  )}
                </button>
              </div>

              {/* Discreet Helper Info */}
              <div className="flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500 mt-2 px-1">
                <span>↵ Enter to send · Shift + ↵ for new line</span>
                <span className="hidden sm:inline">Verified Outstation Assistant</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================
          2. MINIMIZED STATE (Floating Dock Bar)
         ======================================================== */}
      <AnimatePresence>
        {isOpen && isMinimized && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            className="fixed bottom-5 sm:bottom-6 right-4 sm:right-6 z-[60] flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#0B1526] text-white border border-[#1E2E42] shadow-2xl cursor-pointer hover:border-orange/60 transition-all select-none"
            onClick={() => setIsMinimized(false)}
          >
            <div className="w-8 h-8 rounded-lg bg-white/10 p-1 flex items-center justify-center shrink-0">
              <img src="/favicon.svg" alt="Zenera Trips Logo" className="w-full h-full object-contain" />
            </div>

            <div className="flex flex-col text-left mr-2">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-xs text-white">ZENAI</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              </div>
              <span className="text-[11px] text-slate-400">Click to expand</span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMinimized(false);
                }}
                title="Expand chat"
                aria-label="Expand chat"
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 hover:text-white transition-colors"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                </svg>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closeChat();
                  setIsMinimized(false);
                }}
                title="Close chat"
                aria-label="Close chat"
                className="w-7 h-7 rounded-lg bg-white/10 hover:bg-rose-500/30 flex items-center justify-center text-slate-300 hover:text-white transition-colors"
              >
                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========================================================
          3. FLOATING LAUNCHER BUTTON (Avatar Floating Button - Option 2)
         ======================================================== */}
      {!isOpen && (
        <div
          className="fixed z-[60] select-none flex items-center gap-3 group"
          style={{
            bottom: "max(1.25rem, calc(1.25rem + env(safe-area-inset-bottom, 0px)))",
            right: "max(1rem, calc(1rem + env(safe-area-inset-right, 0px)))",
          }}
        >
          {/* Desktop Hover Tooltip (Speech Bubble - Option 2 Reference) */}
          <div className="hidden sm:flex items-center pointer-events-none opacity-0 group-hover:opacity-100 transition-all duration-200 transform translate-x-2 group-hover:translate-x-0">
            <div className="relative bg-white dark:bg-[#0E1A29] border border-slate-200 dark:border-slate-800 text-charcoal dark:text-white px-3.5 py-2 rounded-2xl shadow-[0_10px_30px_rgba(0,0,0,0.12)] dark:shadow-[0_10px_30px_rgba(0,0,0,0.6)] text-left whitespace-nowrap">
              <div className="font-extrabold text-xs tracking-wider uppercase text-charcoal dark:text-white flex items-center gap-1.5">
                <span>Ask ZENAI</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                AI Travel Assistant
              </div>
              {/* Speech Bubble Arrow Tail pointing towards avatar */}
              <div className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-3 h-3 bg-white dark:bg-[#0E1A29] border-r border-t border-slate-200 dark:border-slate-800 rotate-45" />
            </div>
          </div>

          {/* Circular Avatar Orb Floating Button */}
          <motion.button
            type="button"
            onClick={toggleChat}
            aria-label="Open Ask ZENAI AI Travel Assistant"
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            className="relative cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-orange focus-visible:ring-offset-2 rounded-full"
          >
            {/* Outer Subtle Pulse */}
            <span className="absolute inset-0 rounded-full bg-orange/25 animate-ping pointer-events-none duration-1000 opacity-30" />

            {/* Circular Avatar Container with Premium Orange Ring & Shadow */}
            <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full p-[3px] bg-gradient-to-tr from-orange to-orangeLight shadow-[0_8px_25px_rgba(255,106,0,0.45)] dark:shadow-[0_10px_28px_rgba(255,106,0,0.35)] transition-shadow duration-300 group-hover:shadow-[0_12px_32px_rgba(255,106,0,0.6)]">
              {/* Inner Avatar Frame */}
              <div className="w-full h-full rounded-full overflow-hidden bg-gradient-to-b from-[#FFF2E8] to-[#FFE0CC] dark:from-[#1E293B] dark:to-[#0F172A] flex items-center justify-center border-2 border-white dark:border-[#0E1A29]">
                <img
                  src="/zenai/zenai_concierge.png"
                  alt="Ask ZENAI"
                  className="w-full h-full object-cover object-top scale-110 pointer-events-none select-none transition-transform duration-300 group-hover:scale-115"
                  loading="eager"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = "/zenai/zenai_avatar_clean.png";
                  }}
                />
              </div>

              {/* Green Online Status Indicator at Top-Right Corner */}
              <span
                className="absolute top-0 right-0 translate-x-[2px] -translate-y-[2px] flex h-3.5 w-3.5 sm:h-4 sm:w-4 z-10 pointer-events-none"
                title="ZENAI Online"
              >
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3.5 w-3.5 sm:h-4 sm:w-4 bg-emerald-500 border-2 border-white dark:border-[#0E1A29] shadow-sm" />
              </span>
            </div>
          </motion.button>
        </div>
      )}
    </div>
  );
}
