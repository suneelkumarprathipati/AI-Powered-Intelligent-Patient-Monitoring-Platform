/**
 * Streaming endpoint for the AI Clinical Assistant.
 *
 * The browser posts the conversation plus a *snapshot* of the live unit
 * (beds, vitals, NEWS2/SOFA, risk factors, open alerts). The snapshot is
 * injected as system context so every answer can cite real numbers instead of
 * hallucinating them. Transcript rows are written server-side with the trusted
 * service-role client.
 */
import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, type UIMessage } from "ai";

import { createLovableAiGatewayProvider } from "@/lib/ai-gateway.server";

type Body = { messages?: unknown; snapshot?: unknown; sessionId?: unknown };

const SYSTEM = `You are the AI Clinical Assistant embedded in Vitalis ICU, a real-time patient monitoring platform used by ICU physicians and nurses.

Rules:
- Answer using ONLY the live unit snapshot provided below. Cite the exact numbers you used, e.g. "SpO₂ 88% (Bed 02)".
- Be concise and clinical. Use short markdown sections and bullet lists.
- When asked to explain a score, show the sub-score breakdown and how it sums.
- When asked for a protocol, give ordered, actionable steps a bedside nurse can follow.
- Always finish with a one-line "Clinical decision support only — not a substitute for clinician judgement." disclaimer.
- If the snapshot does not contain the answer, say so plainly.`;

function textOf(message: UIMessage | undefined) {
  if (!message) return "";
  return message.parts
    .map((p) => (p.type === "text" ? p.text : ""))
    .join("")
    .trim();
}

async function persist(sessionId: string, role: "user" | "assistant", content: string) {
  if (!content) return;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("copilot_messages")
      .insert({ session_id: sessionId, role, content });
    if (error) console.error("copilot persist failed", error.message);
  } catch (err) {
    console.error("copilot persist threw", err);
  }
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = (await request.json()) as Body;
        const messages = body.messages;
        if (!Array.isArray(messages)) {
          return new Response("messages are required", { status: 400 });
        }
        const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";

        const key = process.env["LOVABLE_API_KEY"];
        if (!key) return new Response("AI is not configured", { status: 500 });

        const uiMessages = messages as UIMessage[];
        const lastUser = [...uiMessages].reverse().find((m) => m.role === "user");
        if (sessionId) await persist(sessionId, "user", textOf(lastUser));

        const gateway = createLovableAiGatewayProvider(key);

        try {
          const result = streamText({
            model: gateway("google/gemini-3.6-flash"),
            system: `${SYSTEM}\n\nLIVE UNIT SNAPSHOT (JSON):\n${JSON.stringify(body.snapshot ?? {})}`,
            messages: await convertToModelMessages(uiMessages),
          });

          return result.toUIMessageStreamResponse({
            originalMessages: uiMessages,
            onFinish: async ({ responseMessage }) => {
              if (sessionId) await persist(sessionId, "assistant", textOf(responseMessage));
            },
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : "AI request failed";
          const status = message.includes("429") ? 429 : message.includes("402") ? 402 : 500;
          return new Response(message, { status });
        }
      },
    },
  },
});
