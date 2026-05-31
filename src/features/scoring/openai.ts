import OpenAI from "openai";
import { z } from "zod";

/**
 * OpenAI client + lead scoring call (Phase E, step E.2).
 *
 * This module is used only by the Trigger.dev scoring worker — never by the
 * ingestion endpoint (rule 2: the endpoint never calls OpenAI inline).
 *
 * The model is asked to return strict JSON; we validate it with Zod before
 * returning. A validation failure throws, which lets the Trigger.dev task retry
 * (rule 5: a scored lead with no usable reasoning is a failed attempt, not a
 * silent success).
 */

// Configured client. Reads OPENAI_API_KEY from the environment.
export const openai = new OpenAI();

// Shape the model must return. Mirrors the leads table: score 0-100, the
// confidence enum, and a non-empty reasoning string (rule 5).
export const scoreResultSchema = z.object({
  score: z.number().int().min(0).max(100),
  confidence: z.enum(["low", "medium", "high"]),
  reasoning: z.string().min(1),
});

export type ScoreResult = z.infer<typeof scoreResultSchema>;

export interface ScoreLeadInput {
  /** The org's qualification prompt (configs.prompt), used as the system role. */
  prompt: string;
  name: string | null;
  email: string | null;
  message: string | null;
}

const OUTPUT_CONTRACT = `Respond with STRICT JSON only — no markdown, no prose outside the JSON.
The JSON must match exactly this shape:
{
  "score": <integer 0-100, how strong a fit this lead is>,
  "confidence": "low" | "medium" | "high",
  "reasoning": "<one short paragraph explaining the score>"
}
Always include a non-empty "reasoning". If the message is too thin to judge,
lower "confidence" rather than omitting fields.`;

export async function scoreLead(input: ScoreLeadInput): Promise<ScoreResult> {
  const system = `${input.prompt}\n\n${OUTPUT_CONTRACT}`;

  const user = [
    `Name: ${input.name ?? "(none provided)"}`,
    `Email: ${input.email ?? "(none provided)"}`,
    `Message: ${input.message ?? "(none provided)"}`,
  ].join("\n");

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });

  const content = completion.choices[0]?.message?.content;
  if (!content) {
    throw new Error("OpenAI returned empty content");
  }

  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    throw new Error(`OpenAI returned non-JSON content: ${content.slice(0, 200)}`);
  }

  // Throws on failure → the Trigger.dev task retries (rule 5).
  return scoreResultSchema.parse(raw);
}
