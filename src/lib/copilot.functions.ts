/**
 * Server-only persistence for the AI Clinical Assistant transcript.
 *
 * The `copilot_messages` table has no anon/authenticated grants — the browser
 * can never touch it directly. Everything goes through these server functions
 * and the trusted service-role client, which is loaded inside the handler so
 * the server-only module never reaches the client bundle.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type CopilotRow = { id: string; role: "user" | "assistant"; content: string };

const SessionInput = z.object({ sessionId: z.string().min(6).max(64) });

export const loadCopilotMessages = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => SessionInput.parse(input))
  .handler(async ({ data }): Promise<CopilotRow[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("copilot_messages")
      .select("id, role, content")
      .eq("session_id", data.sessionId)
      .order("created_at", { ascending: true })
      .limit(200);
    if (error) throw new Error(error.message);
    return (rows ?? []) as CopilotRow[];
  });

export const clearCopilotMessages = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => SessionInput.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("copilot_messages")
      .delete()
      .eq("session_id", data.sessionId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
