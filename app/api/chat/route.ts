// app/api/chat/route.ts
import { getModel } from "@/lib/llm";
import { executeTool } from "@/lib/tools";
import { detectPromptInjection } from "@/lib/detector";
import { writeTrace, TraceRecord } from "@/lib/trace";
import { z } from "zod";
import { Content } from "@google/generative-ai";

// ─── Request Validation Schema ────────────────────────────────────────────────
const MessageSchema = z.object({
  role: z.enum(["user", "model"]),  // Gemini uses "model" not "assistant"
  content: z.string().min(1).max(32000),
});

const RequestSchema = z.object({
  messages: z.array(MessageSchema).min(1).max(100),
  sessionId: z.string().optional(),
});

// ─── SSE Helpers ──────────────────────────────────────────────────────────────
// All SSE events are typed so the client knows what to do with each one

type SSEEvent =
  | { type: "token"; text: string }
  | { type: "tool_start"; name: string; input: Record<string, string> }
  | { type: "tool_done"; name: string; input: Record<string, string>; output: string; latencyMs: number }
  | { type: "error"; message: string }
  | { type: "done"; totalLatencyMs: number };

function encodeSSE(event: SSEEvent): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`);
}

// ─── Route Handler ────────────────────────────────────────────────────────────
export async function POST(req: Request) {
  const requestStart = Date.now();

  // ── 1. Parse + Validate ────────────────────────────────────────────────────
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return new Response(
      JSON.stringify({ error: "Invalid request", details: parsed.error.flatten() }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const { messages, sessionId } = parsed.data;
  const lastUserMessage = messages[messages.length - 1].content;

  // ── 2. Guardrail Check ─────────────────────────────────────────────────────
  const guardResult = detectPromptInjection(lastUserMessage);
  if (guardResult.blocked) {
    writeTrace({
      sessionId,
      userMessage: lastUserMessage,
      toolCalls: [],
      finalAnswer: guardResult.reason!,
      latencyMs: Date.now() - requestStart,
      wasBlocked: true,
    });
    return new Response(
      JSON.stringify({ error: guardResult.reason }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // ── 3. Build Gemini conversation history ───────────────────────────────────
  // Gemini's Content format: { role: "user"|"model", parts: [{ text: "..." }] }
  const history: Content[] = messages.slice(0, -1).map((m) => ({
    role: m.role,
    parts: [{ text: m.content }],
  }));

  // ── 4. Create SSE Stream ───────────────────────────────────────────────────
  const traceToolCalls: TraceRecord["toolCalls"] = [];
  let finalAnswer = "";

  const stream = new ReadableStream({
    async start(controller) {
      const enqueue = (event: SSEEvent) => controller.enqueue(encodeSSE(event));

      try {
        const model = getModel();

        // Convert history to Gemini's format
        // We use sendMessageStream on a chat session for multi-turn
        const chat = model.startChat({ history });

        // ── Agentic Loop ───────────────────────────────────────────────────
        // Gemini stops the stream when it wants to call a tool.
        // We execute the tool, then sendMessageStream again with the result.
        // This loop runs until the model produces a final text response.
        let currentMessage = lastUserMessage;
        let toolResultContent: Content | null = null;

        while (true) {
          let fullResponseText = "";
          let functionCallRequest: { name: string; args: Record<string, string> } | null = null;

          if (toolResultContent) {
            // We're re-entering after a tool call
            // Gemini expects the tool result in a specific Content format
            const toolResultStream = await chat.sendMessageStream(
              toolResultContent.parts as any
            );

            for await (const chunk of toolResultStream.stream) {
              try {
                const candidate = chunk.candidates?.[0];
                if (!candidate) continue;

                for (const part of candidate.content?.parts ?? []) {
                  // Skip "thinking" parts emitted by gemini-2.5-pro
                  if ((part as any).thought) continue;

                  if (part.text) {
                    fullResponseText += part.text;
                    finalAnswer += part.text;
                    enqueue({ type: "token", text: part.text });
                  }
                  // Check if Gemini wants ANOTHER tool call after seeing results
                  if (part.functionCall) {
                    functionCallRequest = {
                      name: part.functionCall.name,
                      args: part.functionCall.args as Record<string, string>,
                    };
                  }
                }
              } catch (chunkErr) {
                console.error("[Chat API] Chunk parse error:", chunkErr);
              }
            }
          } else {
            // First call: send the user's message
            const responseStream = await chat.sendMessageStream(currentMessage);

            for await (const chunk of responseStream.stream) {
              try {
                const candidate = chunk.candidates?.[0];
                if (!candidate) continue;

                for (const part of candidate.content?.parts ?? []) {
                  // Skip "thinking" parts emitted by gemini-2.5-pro
                  if ((part as any).thought) continue;

                  if (part.text) {
                    fullResponseText += part.text;
                    finalAnswer += part.text;
                    enqueue({ type: "token", text: part.text });
                  }
                  if (part.functionCall) {
                    functionCallRequest = {
                      name: part.functionCall.name,
                      args: part.functionCall.args as Record<string, string>,
                    };
                  }
                }
              } catch (chunkErr) {
                console.error("[Chat API] Chunk parse error:", chunkErr);
              }
            }
          }

          // ── Handle Tool Call ─────────────────────────────────────────────
          if (functionCallRequest) {
            const { name, args } = functionCallRequest;
            const toolStart = Date.now();

            // Tell the UI a tool is starting
            enqueue({ type: "tool_start", name, input: args });

            // Execute tool with 5-second timeout
            let toolOutput: string;
            try {
              toolOutput = await Promise.race([
                executeTool(name, args),
                new Promise<string>((_, reject) =>
                  setTimeout(() => reject(new Error("Tool execution timed out after 5s")), 5000)
                ),
              ]);
            } catch (err: any) {
              toolOutput = `Tool error: ${err.message}`;
            }

            const toolLatencyMs = Date.now() - toolStart;
            traceToolCalls.push({ name, input: args, output: toolOutput, latencyMs: toolLatencyMs });

            // Tell the UI the tool is done
            enqueue({ type: "tool_done", name, input: args, output: toolOutput, latencyMs: toolLatencyMs });

            // Package the tool result in Gemini's expected format
            // This gets sent back as the next message in the loop
            toolResultContent = {
              role: "user",           // Gemini expects tool results as "user" role
              parts: [
                {
                  functionResponse: {
                    name,
                    response: { result: toolOutput },
                  },
                },
              ],
            };

            // Reset and loop again
            toolResultContent = toolResultContent;
            currentMessage = "";
          } else {
            // No tool call = model is done
            break;
          }
        }

        // ── 5. Write Audit Trace ───────────────────────────────────────────
        writeTrace({
          sessionId,
          userMessage: lastUserMessage,
          toolCalls: traceToolCalls,
          finalAnswer,
          latencyMs: Date.now() - requestStart,
        });

        enqueue({ type: "done", totalLatencyMs: Date.now() - requestStart });
        controller.close();

      } catch (err: any) {
        console.error("[Chat API] Stream error:", err);
        enqueue({ type: "error", message: err.message ?? "Unknown error" });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no", // Prevents nginx from buffering SSE
    },
  });
}