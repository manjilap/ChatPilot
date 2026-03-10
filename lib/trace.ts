// lib/trace.ts
import Database from "better-sqlite3";
import path from "path";

// Singleton DB connection
// better-sqlite3 is intentionally synchronous — no async/await needed
let db: Database.Database;

function getDb(): Database.Database {
  if (!db) {
    db = new Database(path.join(process.cwd(), "traces.db"));

    // Create table if it doesn't exist
    db.exec(`
      CREATE TABLE IF NOT EXISTS traces (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp    TEXT    NOT NULL,
        session_id   TEXT,
        user_message TEXT    NOT NULL,
        tool_calls   TEXT    NOT NULL DEFAULT '[]',
        final_answer TEXT    NOT NULL DEFAULT '',
        latency_ms   INTEGER NOT NULL DEFAULT 0,
        model        TEXT    NOT NULL DEFAULT 'gemini-2.5-pro',
        was_blocked  INTEGER NOT NULL DEFAULT 0
      )
    `);
  }
  return db;
}

export type TraceRecord = {
  sessionId?: string;
  userMessage: string;
  toolCalls: Array<{
    name: string;
    input: Record<string, string>;
    output: string;
    latencyMs: number;
  }>;
  finalAnswer: string;
  latencyMs: number;
  wasBlocked?: boolean;
};

export function writeTrace(record: TraceRecord): void {
  try {
    const database = getDb();
    database
      .prepare(
        `INSERT INTO traces 
         (timestamp, session_id, user_message, tool_calls, final_answer, latency_ms, was_blocked)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        new Date().toISOString(),
        record.sessionId ?? null,
        record.userMessage,
        JSON.stringify(record.toolCalls),
        record.finalAnswer,
        record.latencyMs,
        record.wasBlocked ? 1 : 0
      );
  } catch (err) {
    // Never let trace writing crash the request
    console.error("[Trace] Failed to write trace:", err);
  }
}