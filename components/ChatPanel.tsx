// components/ChatPanel.tsx
"use client";
import { useState, useRef, useEffect } from "react";
import { useChatStore } from "@/store/chatstore";
import { useChat } from "@/hooks/useChat";
import MessageBubble from "./MessageBubble";
import ThinkingIndicator from "./ThinkingIndicator";

export default function ChatPanel() {
  const [input, setInput] = useState("");
  const { sessions, activeSessionId, isStreaming, error } = useChatStore();
  const messages = sessions.find((s) => s.id === activeSessionId)?.messages ?? [];
  const { sendMessage, regenerate } = useChat();
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isStreaming) return;
    const text = input;
    setInput("");
    await sendMessage(text);
  };

  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === "model");
  const showThinking = isStreaming && lastAssistantMsg?.content === "";

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-4 border-b border-zinc-800">
        <h1 className="text-sm font-bold tracking-widest text-zinc-400 uppercase">
          Chat Copilot
        </h1>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center text-zinc-600 text-sm mt-20">
            Ask anything. Try: "What are your pricing plans?" or "What is 144 * 7?"
          </div>
        )}
        {messages.map((msg, i) => (
          <MessageBubble
            key={msg.id}
            message={msg}
            isLast={i === messages.length - 1}
            onRegenerate={msg.role === "model" && i === messages.length - 1 ? regenerate : undefined}
          />
        ))}
        {showThinking && <ThinkingIndicator />}
        {error && (
          <div className="text-red-400 text-sm bg-red-950 border border-red-800 rounded px-4 py-2">
            {error}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="px-6 py-4 border-t border-zinc-800">
        <div className="flex gap-3">
          <input
            className="flex-1 bg-zinc-900 border border-zinc-700 rounded px-4 py-2.5 text-sm focus:outline-none focus:border-zinc-500 placeholder:text-zinc-600 disabled:opacity-50 transition-colors"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
            placeholder="Type a message..."
            disabled={isStreaming}
          />
          <button
            onClick={handleSend}
            disabled={isStreaming || !input.trim()}
            className="px-5 py-2.5 bg-zinc-100 text-zinc-950 text-sm font-semibold rounded hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isStreaming ? "..." : "Send"}
          </button>
        </div>
      </div>
    </div>
  );
}