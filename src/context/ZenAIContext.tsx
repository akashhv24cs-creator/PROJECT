import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "../hooks/useAuth";
import { sendChatMessage } from "../services/chat.service";
import { ChatMessage, ZenAIContextType, AvatarState } from "../types/chat";

const ZenAIContext = createContext<ZenAIContextType | undefined>(undefined);

function generateUUID(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `conv_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
}

export const ZenAIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, userProfile } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [conversationId, setConversationId] = useState<string>(() => generateUUID());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastFailedMessage, setLastFailedMessage] = useState<string | null>(null);
  const [avatarState, setAvatarState] = useState<AvatarState>("idle");
  const avatarTimerRef = useRef<any>(null);
  const hasInitializedWelcome = useRef(false);
  const messagesRef = useRef<ChatMessage[]>(messages);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const transitionAvatar = useCallback((newState: AvatarState, durationMs?: number) => {
    if (avatarTimerRef.current) {
      clearTimeout(avatarTimerRef.current);
      avatarTimerRef.current = null;
    }
    setAvatarState(newState);
    if (durationMs) {
      avatarTimerRef.current = setTimeout(() => {
        setAvatarState("idle");
      }, durationMs);
    }
  }, []);

  // Initialize or update welcome greeting based on requirements
  const resetToWelcome = useCallback(() => {
    const greeting = "Hi! I'm ZENAI, your AI travel assistant.\nHow can I help you today?\n\nYou can ask me about trips, vehicles, destinations, and your bookings.";

    setMessages([
      {
        id: "welcome_initial",
        role: "assistant",
        content: greeting,
        timestamp: new Date(),
      },
    ]);
  }, []);

  useEffect(() => {
    if (!hasInitializedWelcome.current || messages.length === 0) {
      resetToWelcome();
      hasInitializedWelcome.current = true;
    }
  }, [resetToWelcome, messages.length]);

  const openChat = useCallback((initialPrompt?: string) => {
    setIsOpen(true);
    transitionAvatar("welcome", 3500);
    if (initialPrompt && initialPrompt.trim()) {
      setInput(initialPrompt.trim());
    }
  }, [transitionAvatar]);

  const closeChat = useCallback(() => {
    setIsOpen(false);
    setAvatarState("idle");
  }, []);

  const toggleChat = useCallback(() => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        transitionAvatar("welcome", 3500);
      } else {
        setAvatarState("idle");
      }
      return next;
    });
  }, [transitionAvatar]);

  const resetChat = useCallback(() => {
    const newId = generateUUID();
    setConversationId(newId);
    setErrorMsg(null);
    setLastFailedMessage(null);
    transitionAvatar("welcome", 3500);
    resetToWelcome();
  }, [resetToWelcome, transitionAvatar]);

  const sendMessage = useCallback(
    async (customText?: string) => {
      const textToSend = (customText !== undefined ? customText : input).trim();

      if (!textToSend || isTyping) {
        return;
      }

      if (!currentUser?.uid) {
        const userMsgId = `user_${Date.now()}`;
        const userMessage: ChatMessage = {
          id: userMsgId,
          role: "user",
          content: textToSend,
          timestamp: new Date(),
        };
        const authExplanation: ChatMessage = {
          id: `auth_req_${Date.now()}`,
          role: "assistant",
          content: "Please sign in to your Zenera account to chat with ZENAI, get customized trip quotes, vehicle comparisons, and manage your bookings.",
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, userMessage, authExplanation]);
        setInput("");
        setErrorMsg("Please sign in to chat with ZENAI.");
        transitionAvatar("welcome", 2500);
        return;
      }

      const userMsgId = `user_${Date.now()}`;
      const userMessage: ChatMessage = {
        id: userMsgId,
        role: "user",
        content: textToSend,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setInput("");
      setIsTyping(true);
      setErrorMsg(null);
      setLastFailedMessage(null);
      transitionAvatar("thinking");

      // Extract recent multi-turn history (excluding welcome greeting and error bubbles)
      const recentHistory = messagesRef.current
        .filter((m) => m.id !== "welcome_initial" && !m.isError)
        .slice(-10)
        .map((m) => ({
          role: m.role,
          content: m.content,
        }));

      try {
        const response = await sendChatMessage({
          message: textToSend,
          conversationId,
          uid: currentUser.uid,
          history: recentHistory,
        });

        if (response?.conversationId && response.conversationId !== conversationId) {
          setConversationId(response.conversationId);
        }

        const replyContent = response?.reply?.trim() || "I'm ready to help plan your trip. What details would you like to know?";

        setMessages((prev) => [
          ...prev,
          {
            id: `ai_${Date.now()}`,
            role: "assistant",
            content: replyContent,
            timestamp: new Date(),
          },
        ]);

        transitionAvatar("speaking", 4500);
      } catch (err: any) {
        const friendlyErr = err?.message || "Failed to reach ZENAI. Please check your connection and try again.";
        setErrorMsg(friendlyErr);
        setLastFailedMessage(textToSend);
        transitionAvatar("error", 4000);

        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            role: "assistant",
            content: friendlyErr,
            timestamp: new Date(),
            isError: true,
          },
        ]);
      } finally {
        setIsTyping(false);
      }
    },
    [input, isTyping, currentUser, conversationId, transitionAvatar]
  );

  const retryLastMessage = useCallback(async () => {
    if (lastFailedMessage) {
      await sendMessage(lastFailedMessage);
    }
  }, [lastFailedMessage, sendMessage]);

  const value: ZenAIContextType = {
    isOpen,
    openChat,
    closeChat,
    toggleChat,
    messages,
    input,
    setInput,
    isTyping,
    errorMsg,
    lastFailedMessage,
    sendMessage,
    resetChat,
    retryLastMessage,
    conversationId,
    avatarState,
    setAvatarState,
  };

  return <ZenAIContext.Provider value={value}>{children}</ZenAIContext.Provider>;
};

export const useZenAI = (): ZenAIContextType => {
  const context = useContext(ZenAIContext);
  if (!context) {
    throw new Error("useZenAI must be used within a ZenAIProvider");
  }
  return context;
};
