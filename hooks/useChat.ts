"use client";
import { useChatStore } from "@/store/chatstore";

export function useChat() {
  const store = useChatStore();

  async function sendMessage(userInput: string) {
    if (!userInput.trim() || store.isStreaming) return;

    // Optimistically add user message to UI
    store.addUserMessage(userInput);
    const assistantMsgId = store.addAssistantMessage();
    store.clearToolCalls();
    store.setStreaming(true);
    store.setError(null);

    // Build messages array for API (exclude the empty assistant placeholder)
    const state = useChatStore.getState();
    const activeSession = state.sessions.find((s) => s.id === state.activeSessionId);
    const allMessages = (activeSession?.messages ?? [])
      .filter((m) => !(m.id === assistantMsgId && m.content === ""))
      .map((m) => ({ role: m.role, content: m.content }));

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: allMessages,
          sessionId: state.activeSessionId,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Request failed" }));
        throw new Error(err.error ?? "Request failed");
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      const runningToolIds: Record<string, string> = {};
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        // Keep the last incomplete line in the buffer
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          try {
            const event = JSON.parse(line.slice(5).trim());

            switch (event.type) {
              case "token":
                store.appendToMessage(assistantMsgId, event.text);
                break;

              case "tool_start": {
                const tcId = store.startToolCall(event.name, event.input);
                runningToolIds[event.name] = tcId;
                break;
              }

              case "tool_done": {
                const tcId = runningToolIds[event.name];
                if (tcId) store.completeToolCall(tcId, event.output, event.latencyMs);
                break;
              }

              case "done":
                store.setTotalLatency(event.totalLatencyMs);
                break;

              case "error":
                store.setError(event.message);
                break;
            }
          } catch {
            // Malformed SSE line — skip
          }
        }
      }
    } catch (err: any) {
      store.setError(err.message ?? "Something went wrong");
      // Remove the empty assistant placeholder on error
      const currentState = useChatStore.getState();
      useChatStore.setState({
        sessions: currentState.sessions.map((s) =>
          s.id === currentState.activeSessionId
            ? { ...s, messages: s.messages.filter((m) => m.id !== assistantMsgId) }
            : s
        ),
      });
    } finally {
      store.setStreaming(false);
    }
  }

  async function regenerate() {
    const state = useChatStore.getState();
    const session = state.sessions.find((s) => s.id === state.activeSessionId);
    const msgs = session?.messages ?? [];
    const lastUser = [...msgs].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    store.regenerateLast();
    await sendMessage(lastUser.content);
  }

  return { sendMessage, regenerate };
}
