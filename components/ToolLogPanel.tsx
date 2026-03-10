// components/ToolLogPanel.tsx
"use client";
import { useChatStore } from "@/store/chatstore";

export default function ToolLogPanel() {
  const { toolCalls, totalLatencyMs, isStreaming } = useChatStore();

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-4 border-b border-zinc-800">
        <h2 className="text-xs font-bold tracking-widest text-zinc-400 uppercase">
          Tool Calls & Trace
        </h2>
        {totalLatencyMs !== null && (
          <div className="text-xs text-zinc-600 mt-1">
            Total: {totalLatencyMs}ms
          </div>
        )}
      </div>

      {/* Tool Call Entries */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {toolCalls.length === 0 && (
          <div className="text-xs text-zinc-700 mt-4 text-center">
            Tool calls will appear here
          </div>
        )}

        {toolCalls.map((tc) => (
          <div
            key={tc.id}
            className={`
              border rounded p-3 text-xs space-y-2 transition-colors
              ${tc.status === "running"
                ? "border-yellow-800 bg-yellow-950/20"
                : tc.status === "error"
                ? "border-red-800 bg-red-950/20"
                : "border-zinc-800 bg-zinc-900/40"
              }
            `}
          >
            {/* Tool name + status */}
            <div className="flex items-center justify-between">
              <span className="font-bold text-purple-400 font-mono">{tc.name}()</span>
              <span className={`
                text-xs px-1.5 py-0.5 rounded font-mono
                ${tc.status === "running"
                  ? "bg-yellow-900 text-yellow-400 animate-pulse"
                  : tc.status === "error"
                  ? "bg-red-900 text-red-400"
                  : "bg-emerald-900/40 text-emerald-500"
                }
              `}>
                {tc.status === "running" ? "running" : tc.status === "error" ? "error" : "done"}
              </span>
            </div>

            {/* Input */}
            <div>
              <span className="text-zinc-600 uppercase tracking-wider">Input</span>
              <div className="mt-1 bg-zinc-950 rounded p-2 font-mono text-zinc-400 break-all">
                {JSON.stringify(tc.input)}
              </div>
            </div>

            {/* Output */}
            {tc.output && (
              <div>
                <span className="text-zinc-600 uppercase tracking-wider">Output</span>
                <div className="mt-1 bg-zinc-950 rounded p-2 font-mono text-zinc-300 break-all max-h-32 overflow-y-auto">
                  {tc.output}
                </div>
              </div>
            )}

            {/* Latency */}
            {tc.latencyMs !== undefined && (
              <div className="text-zinc-600">
                ⏱ {tc.latencyMs}ms
              </div>
            )}
          </div>
        ))}

        {/* Live indicator */}
        {isStreaming && (
          <div className="text-xs text-zinc-700 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
            Streaming...
          </div>
        )}
      </div>
    </div>
  );
}