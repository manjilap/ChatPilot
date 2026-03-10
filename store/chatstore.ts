// store/chatstore.ts
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { nanoid } from "nanoid";

// ─── Types ────────────────────────────────────────────────────────────────────

export type MessageRole = "user" | "model";

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: number;
}

export interface Session {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface ToolCallEntry {
  id: string;
  name: string;
  input: Record<string, string>;
  output?: string;
  status: "running" | "done" | "error";
  latencyMs?: number;
  startedAt: number;
}

export interface ChatStore {
  // Session state (persisted)
  sessions: Session[];
  activeSessionId: string;

  // Transient state (not persisted)
  toolCalls: ToolCallEntry[];
  isStreaming: boolean;
  totalLatencyMs: number | null;
  error: string | null;

  // Session actions
  createSession: () => string;
  switchSession: (id: string) => void;
  deleteSession: (id: string) => void;

  // Message actions
  addUserMessage: (content: string) => string;
  addAssistantMessage: () => string;
  appendToMessage: (id: string, text: string) => void;
  regenerateLast: () => void;

  // Tool call actions
  startToolCall: (name: string, input: Record<string, string>) => string;
  completeToolCall: (id: string, output: string, latencyMs: number) => void;
  failToolCall: (id: string, error: string) => void;

  // Stream lifecycle
  setStreaming: (v: boolean) => void;
  setTotalLatency: (ms: number) => void;
  setError: (msg: string | null) => void;
  clearToolCalls: () => void;
  reset: () => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function createNewSession(): Session {
  return {
    id: nanoid(),
    title: "New Chat",
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

function getActiveSession(state: { sessions: Session[]; activeSessionId: string }): Session | undefined {
  return state.sessions.find((s) => s.id === state.activeSessionId);
}

function updateActiveSession(
  sessions: Session[],
  activeSessionId: string,
  updater: (session: Session) => Session
): Session[] {
  return sessions.map((s) =>
    s.id === activeSessionId ? updater(s) : s
  );
}

// ─── Store ────────────────────────────────────────────────────────────────────

const initialSession = createNewSession();

export const useChatStore = create<ChatStore>()(
  persist(
    (set, get) => ({
      sessions: [initialSession],
      activeSessionId: initialSession.id,

      toolCalls: [],
      isStreaming: false,
      totalLatencyMs: null,
      error: null,

      // ── Session Actions ─────────────────────────────────────────────────

      createSession: () => {
        const newSession = createNewSession();
        set((s) => ({
          sessions: [newSession, ...s.sessions],
          activeSessionId: newSession.id,
          toolCalls: [],
          totalLatencyMs: null,
          error: null,
        }));
        return newSession.id;
      },

      switchSession: (id) => {
        set({
          activeSessionId: id,
          toolCalls: [],
          totalLatencyMs: null,
          error: null,
        });
      },

      deleteSession: (id) => {
        const { sessions, activeSessionId } = get();
        const remaining = sessions.filter((s) => s.id !== id);

        if (remaining.length === 0) {
          // Always keep at least one session
          const fresh = createNewSession();
          set({
            sessions: [fresh],
            activeSessionId: fresh.id,
            toolCalls: [],
            totalLatencyMs: null,
            error: null,
          });
          return;
        }

        set({
          sessions: remaining,
          activeSessionId: id === activeSessionId ? remaining[0].id : activeSessionId,
          toolCalls: [],
          totalLatencyMs: null,
          error: null,
        });
      },

      // ── Message Actions ─────────────────────────────────────────────────

      addUserMessage: (content) => {
        const msgId = nanoid();
        const now = Date.now();
        set((s) => {
          const session = getActiveSession(s);
          const isFirstMessage = session && session.messages.length === 0;
          const title = isFirstMessage
            ? content.slice(0, 40) + (content.length > 40 ? "..." : "")
            : undefined;

          return {
            sessions: updateActiveSession(s.sessions, s.activeSessionId, (sess) => ({
              ...sess,
              title: title ?? sess.title,
              messages: [...sess.messages, { id: msgId, role: "user", content, createdAt: now }],
              updatedAt: now,
            })),
            error: null,
          };
        });
        return msgId;
      },

      addAssistantMessage: () => {
        const msgId = nanoid();
        const now = Date.now();
        set((s) => ({
          sessions: updateActiveSession(s.sessions, s.activeSessionId, (sess) => ({
            ...sess,
            messages: [...sess.messages, { id: msgId, role: "model", content: "", createdAt: now }],
            updatedAt: now,
          })),
        }));
        return msgId;
      },

      appendToMessage: (id, text) => {
        set((s) => ({
          sessions: updateActiveSession(s.sessions, s.activeSessionId, (sess) => ({
            ...sess,
            messages: sess.messages.map((m) =>
              m.id === id ? { ...m, content: m.content + text } : m
            ),
            updatedAt: Date.now(),
          })),
        }));
      },

      regenerateLast: () => {
        set((s) => {
          const session = getActiveSession(s);
          if (!session) return {};
          const msgs = session.messages;
          const withoutLast = msgs[msgs.length - 1]?.role === "model"
            ? msgs.slice(0, -1)
            : msgs;
          return {
            sessions: updateActiveSession(s.sessions, s.activeSessionId, (sess) => ({
              ...sess,
              messages: withoutLast,
              updatedAt: Date.now(),
            })),
            toolCalls: [],
            totalLatencyMs: null,
            error: null,
          };
        });
      },

      // ── Tool Call Actions ───────────────────────────────────────────────

      startToolCall: (name, input) => {
        const id = nanoid();
        set((s) => ({
          toolCalls: [...s.toolCalls, { id, name, input, status: "running", startedAt: Date.now() }],
        }));
        return id;
      },

      completeToolCall: (id, output, latencyMs) => {
        set((s) => ({
          toolCalls: s.toolCalls.map((tc) =>
            tc.id === id ? { ...tc, status: "done", output, latencyMs } : tc
          ),
        }));
      },

      failToolCall: (id, error) => {
        set((s) => ({
          toolCalls: s.toolCalls.map((tc) =>
            tc.id === id ? { ...tc, status: "error", output: error } : tc
          ),
        }));
      },

      // ── Stream Lifecycle ────────────────────────────────────────────────

      setStreaming: (v) => set({ isStreaming: v }),
      setTotalLatency: (ms) => set({ totalLatencyMs: ms }),
      setError: (msg) => set({ error: msg }),
      clearToolCalls: () => set({ toolCalls: [] }),
      reset: () => {
        const newSession = createNewSession();
        set({
          sessions: [newSession],
          activeSessionId: newSession.id,
          toolCalls: [],
          isStreaming: false,
          totalLatencyMs: null,
          error: null,
        });
      },
    }),
    {
      name: "chatpilot-sessions",
      partialize: (state) => ({
        sessions: state.sessions,
        activeSessionId: state.activeSessionId,
      }),
    }
  )
);
