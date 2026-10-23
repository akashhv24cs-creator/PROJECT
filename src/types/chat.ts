export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  isError?: boolean;
}

export interface SendChatMessageParams {
  message: string;
  conversationId: string;
  uid: string;
  history?: { role: "user" | "assistant"; content: string }[];
}

export interface SendChatMessageResponse {
  reply: string;
  conversationId?: string;
}

export interface QuickSuggestion {
  label: string;
  query: string;
}

export type AvatarState =
  | "idle"
  | "welcome"
  | "thinking"
  | "speaking"
  | "happy"
  | "error"
  | "listening";

export interface ZenAIContextType {
  isOpen: boolean;
  openChat: (initialPrompt?: string) => void;
  closeChat: () => void;
  toggleChat: () => void;
  messages: ChatMessage[];
  input: string;
  setInput: (value: string) => void;
  isTyping: boolean;
  errorMsg: string | null;
  lastFailedMessage: string | null;
  sendMessage: (customText?: string) => Promise<void>;
  resetChat: () => void;
  retryLastMessage: () => Promise<void>;
  conversationId: string;
  avatarState: AvatarState;
  setAvatarState: (state: AvatarState) => void;
}
