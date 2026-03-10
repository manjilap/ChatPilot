// components/Sidebar.tsx
"use client";
import { useChatStore } from "@/store/chatstore";

export default function Sidebar() {
  const { sessions, activeSessionId, createSession, switchSession, deleteSession, isStreaming } = useChatStore();

  const sorted = [...sessions].sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div className="flex flex-col h-full bg-zinc-950 border-r border-zinc-800">
      <div className="px-3 py-4 border-b border-zinc-800">
        <button
          onClick={() => createSession()}
          disabled={isStreaming}
          className="w-full px-3 py-2 text-xs font-semibold tracking-wider uppercase bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          + New Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {sorted.map((session) => {
          const isActive = session.id === activeSessionId;
          return (
            <div
              key={session.id}
              className={`group flex items-center gap-1 px-3 py-2.5 mx-1 rounded cursor-pointer transition-colors ${isActive ? "bg-zinc-800 text-zinc-100" : "text-zinc-500 hover:bg-zinc-900 hover:text-zinc-300"}`}
              onClick={() => !isStreaming && switchSession(session.id)}
            >
              <div className="flex-1 min-w-0">
                <div className="text-xs truncate">{session.title}</div>
                <div className="text-[10px] text-zinc-600 mt-0.5">
                  {session.messages.length} messages
                </div>
              </div>
              {sessions.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isStreaming) deleteSession(session.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 text-zinc-600 hover:text-red-400 text-xs px-1 transition-opacity"
                >
                  x
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
