import fs from "fs";
import path from "path";


export async function local_search(query: string): Promise<string> {
  const dataDir = path.join(process.cwd(), "data");
  
  if (!fs.existsSync(dataDir)) {
    return "Knowledge base is empty. No data directory found.";
  }

  const files = fs.readdirSync(dataDir);
  const results: string[] = [];
  const queryTerms = query.toLowerCase().split(" ").filter(Boolean);

  for (const file of files) {
    const filePath = path.join(dataDir, file);
    const content = fs.readFileSync(filePath, "utf-8");

    let lines: string[] = [];

    // Handle both plain text and JSON files
    if (file.endsWith(".json")) {
      try {
        const parsed = JSON.parse(content);
        // Flatten JSON to searchable lines
        lines = JSON.stringify(parsed, null, 2).split("\n");
      } catch {
        lines = content.split("\n");
      }
    } else {
      lines = content.split("\n");
    }

    for (const line of lines) {
      const lineLower = line.toLowerCase();
      // Score: how many query terms appear in this line
      const score = queryTerms.filter((term) => lineLower.includes(term)).length;
      if (score > 0) {
        results.push({ score, text: `[${file}] ${line.trim()}` } as any);
      }
    }
  }

  if (results.length === 0) return `No results found for: "${query}"`;

  // Sort by relevance score, return top 5
  return (results as any[])
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((r) => r.text)
    .join("\n");
}


export async function calculator(expression: string): Promise<string> {

  const cleaned = expression.replace(/\s/g, "");

  // Whitelist: digits, operators, parens, decimal point, percent
  const SAFE_PATTERN = /^[\d\+\-\*\/\(\)\.\%\^]+$/;

  if (!SAFE_PATTERN.test(cleaned)) {
    return `Error: Expression contains invalid characters. Only digits and +, -, *, /, (, ), %, ^ are allowed.`;
  }

  // Additional guard: block consecutive operators (e.g. "1++2")
  if (/[\+\-\*\/]{2,}/.test(cleaned)) {
    return `Error: Invalid expression format.`;
  }

  try {
    const result = new Function(`"use strict"; return (${expression})`)();

    if (typeof result !== "number" || !isFinite(result)) {
      return `Error: Result is not a valid number (got: ${result})`;
    }

    return `${expression} = ${result}`;
  } catch (err: any) {
    return `Error evaluating expression: ${err.message}`;
  }
}

export const toolRegistry: Record<string, (args: Record<string, string>) => Promise<string>> = {
  local_search: (args) => local_search(args.query),
  calculator: (args) => calculator(args.expression),
};

export async function executeTool(
  name: string,
  args: Record<string, string>
): Promise<string> {
  const executor = toolRegistry[name];
  if (!executor) return `Error: Unknown tool "${name}"`;
  return executor(args);
}