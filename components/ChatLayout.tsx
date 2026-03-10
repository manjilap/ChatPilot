// components/ChatLayout.tsx
"use client";
import Sidebar from "./Sidebar";
import ChatPanel from "./ChatPanel";
import ToolLogPanel from "./ToolLogPanel";

export default function ChatLayout() {
  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-100 font-mono overflow-hidden">
      <div className="w-56 shrink-0">
        <Sidebar />
      </div>
      <div className="flex-1 min-w-0">
        <ChatPanel />
      </div>
      <div className="w-96 border-l border-zinc-800 shrink-0">
        <ToolLogPanel />
      </div>
    </div>
  );
}
