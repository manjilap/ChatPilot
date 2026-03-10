// components/ThinkingIndicator.tsx
export default function ThinkingIndicator() {
  return (
    <div className="flex justify-start">
      <div className="bg-transparent border border-zinc-800 rounded px-4 py-3 text-sm">
        <div className="text-xs text-emerald-600 font-semibold tracking-wider mb-1.5">
          ASSISTANT
        </div>
        <div className="flex gap-1 items-center text-zinc-500">
          <span className="animate-bounce" style={{ animationDelay: "0ms" }}>●</span>
          <span className="animate-bounce" style={{ animationDelay: "150ms" }}>●</span>
          <span className="animate-bounce" style={{ animationDelay: "300ms" }}>●</span>
          <span className="ml-2 text-xs">Thinking...</span>
        </div>
      </div>
    </div>
  );
}