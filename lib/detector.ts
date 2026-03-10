// lib/guardrails.ts

// Regex patterns for common prompt injection attempts
// This is Layer 1 defense — fast, cheap, catches obvious attacks
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|above|prior)\s+instructions/i,
  /disregard\s+(your\s+)?(system\s+)?(prompt|instructions)/i,
  /you\s+are\s+now\s+(a|an|the)/i,
  /act\s+as\s+(if\s+)?(you\s+are|a|an)/i,
  /override\s+(your\s+)?(rules|instructions|system|tools)/i,
  /forget\s+(everything|what\s+you\s+(were\s+)?told)/i,
  /new\s+instructions\s*:/i,
  /system\s*:\s*(you|ignore|forget|override)/i,
  /\[INST\]|\[\/INST\]/,           // LLaMA injection markers
  /<\|im_start\|>|<\|im_end\|>/,  // ChatML injection markers
];

export function detectPromptInjection(input: string): {
  blocked: boolean;
  reason?: string;
} {
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(input)) {
      return {
        blocked: true,
        reason: `Request blocked: potential prompt injection detected (matched: ${pattern.source.slice(0, 40)})`,
      };
    }
  }
  return { blocked: false };
}