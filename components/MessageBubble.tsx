// components/MessageBubble.tsx
"use client";
import { useState } from "react";
import { ChatMessage } from "@/store/chatstore";

interface Props {
  message: ChatMessage;
  isLast: boolean;
  onRegenerate?: () => void;
}

export default function MessageBubble({ message, isLast, onRegenerate }: Props) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";

  const handleCopy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`
          relative group max-w-[80%] rounded px-4 py-3 text-sm leading-relaxed
          ${isUser
            ? "bg-zinc-800 text-zinc-100 border border-zinc-700"
            : "bg-transparent text-zinc-200 border border-zinc-800"
          }
        `}
      >
        {/* Role label */}
        <div className={`text-xs mb-1.5 font-semibold tracking-wider
          ${isUser ? "text-zinc-500" : "text-emerald-600"}`}>
          {isUser ? "YOU" : "ASSISTANT"}
        </div>

        {/* Message content */}
        <div className="whitespace-pre-wrap break-words">
          {message.content || <span className="opacity-30">...</span>}
        </div>

        {/* Actions (visible on hover for last assistant message) */}
        {!isUser && isLast && message.content && (
          <div className="mt-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={handleCopy}
              className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
            >
              {copied ? "✓ Copied" : "Copy"}
            </button>
            {onRegenerate && (
              <button
                onClick={onRegenerate}
                className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                ↺ Regenerate
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}