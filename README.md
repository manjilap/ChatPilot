# ChatPilot

An AI-powered chat application built with Next.js and Google's Gemini 2.5 Pro model. Features real-time streaming responses, tool calling capabilities, prompt injection protection, and conversation history persistence.

## Features

- **AI Chat Interface** - Clean, responsive chat UI with real-time streaming responses
- **Tool Calling** - Integrated tools for local knowledge base search and mathematical calculations
- **Prompt Injection Protection** - Built-in guardrails to detect and block common injection attacks
- **Session Management** - Multiple chat sessions with persistent conversation history
- **Tool Logging Panel** - Real-time visibility into tool calls, inputs, outputs, and latency
- **Trace Logging** - SQLite-based logging for debugging and analytics

## Tech Stack

### Frontend
- **Next.js 16** - React framework with App Router
- **React 19** - UI library
- **TypeScript** - Type-safe development
- **Tailwind CSS 4** - Utility-first styling
- **Zustand** - Lightweight state management with persistence

### Backend
- **Next.js API Routes** - Serverless API endpoints
- **Google Generative AI SDK** - Gemini 2.5 Pro integration
- **Zod** - Runtime schema validation
- **better-sqlite3** - SQLite database for trace logging

### Tools & Utilities
- **nanoid** - Unique ID generation
- **ESLint** - Code linting

## Project Structure

```
chatpilot/
├── app/
│   ├── api/chat/route.ts    # SSE streaming chat endpoint
│   ├── layout.tsx           # Root layout
│   └── page.tsx             # Main page
├── components/
│   ├── ChatLayout.tsx       # Main layout with sidebar and panels
│   ├── ChatPanel.tsx        # Message display and input
│   ├── MessageBubble.tsx    # Individual message rendering
│   ├── Sidebar.tsx          # Session management
│   ├── ThinkingIndicator.tsx # Loading state
│   └── ToolLogPanel.tsx     # Tool call visualization
├── data/
│   ├── docs.txt             # Knowledge base documents
│   └── faq.json             # FAQ data for local search
├── hooks/
│   └── useChat.ts           # Chat functionality hook
├── lib/
│   ├── detector.ts          # Prompt injection detection
│   ├── llm.ts               # Gemini model configuration
│   ├── tools.ts             # Tool implementations
│   └── trace.ts             # SQLite trace logging
└── store/
    └── chatstore.ts         # Zustand state management
```

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm, yarn, pnpm, or bun
- Google AI API key (Gemini)

### Installation

1. Clone the repository and navigate to the project:
   ```bash
   cd chatpilot
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env.local` file in the root directory:
   ```env
   GEMINI_API_KEY=your_google_ai_api_key_here
   ```

4. Run the development server:
   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000) in your browser.

### Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |

## Available Tools

The AI assistant has access to the following tools:

### 1. Local Search (`local_search`)
Searches through local documentation and FAQ files to find relevant information about product features, policies, or topics covered in the knowledge base.

### 2. Calculator (`calculator`)
Evaluates mathematical expressions supporting basic operators: `+`, `-`, `*`, `/`, `(`, `)`, `%`, `^`

## License

MIT
