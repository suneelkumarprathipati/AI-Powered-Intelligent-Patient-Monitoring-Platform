import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { Bot, Eraser, Stethoscope, X } from "lucide-react";
import { toast } from "sonner";

import { clinicalSnapshot } from "@/lib/monitoring";
import { useMonitoring } from "@/lib/monitoring-store";
import { clearCopilotMessages, loadCopilotMessages } from "@/lib/copilot.functions";
import { Button } from "@/components/ui/button";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";

const PRESETS = [
  "Summarize Patient Bed 04 risk",
  "Explain the NEWS2 score calculation for the highest-risk bed",
  "Suggest an emergency protocol for SpO₂ dropping below 88%",
];

function sessionKey() {
  const existing = localStorage.getItem("vitalis-copilot-session");
  if (existing) return existing;
  const id = `s-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  localStorage.setItem("vitalis-copilot-session", id);
  return id;
}

/** Slide-out AI Clinical Assistant. One persistent conversation per browser. */
export function CopilotDrawer() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [initial, setInitial] = useState<UIMessage[] | null>(null);
  const { patients, alerts, hospitalId } = useMonitoring();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const snapshotRef = useRef<unknown>(null);
  snapshotRef.current = clinicalSnapshot(
    patients.filter((p) => p.hospitalId === hospitalId),
    alerts,
  );
  const sessionRef = useRef("");
  sessionRef.current = sessionId;

  useEffect(() => {
    const id = sessionKey();
    setSessionId(id);
    loadCopilotMessages({ data: { sessionId: id } })
      .then((rows) =>
        setInitial(
          rows.map((r) => ({
            id: r.id,
            role: r.role,
            parts: [{ type: "text" as const, text: r.content }],
          })),
        ),
      )
      .catch(() => setInitial([]));
  }, []);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        prepareSendMessagesRequest: ({ messages }) => ({
          body: {
            messages,
            snapshot: snapshotRef.current,
            sessionId: sessionRef.current,
          },
        }),
      }),
    [],
  );

  const { messages, sendMessage, status, setMessages } = useChat({
    id: "copilot",
    transport,
    onError: (e) => toast.error(e.message || "The AI assistant could not respond."),
  });

  // Hydrate the persisted transcript once it arrives from the server.
  useEffect(() => {
    if (initial && initial.length > 0) setMessages(initial);
  }, [initial, setMessages]);

  useEffect(() => {
    if (open) textareaRef.current?.focus();
  }, [open, status]);

  const send = (text: string) => {
    if (!text.trim()) return;
    setInput("");
    void sendMessage({ text: text.trim() });
  };

  return (
    <>
      <Button
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-5 right-5 z-40 gap-2 rounded-full shadow-lg"
      >
        <Stethoscope className="size-4" />
        AI Clinical Assistant
      </Button>

      {open && (
        <aside className="panel fixed bottom-0 right-0 z-50 flex h-[min(660px,100dvh)] w-full flex-col rounded-none sm:bottom-4 sm:right-4 sm:h-[660px] sm:w-[420px] sm:rounded-xl">
          <header className="flex items-center gap-2 border-b border-border px-4 py-3">
            <Bot className="size-4 text-primary" />
            <div>
              <p className="text-sm font-semibold">AI Clinical Assistant</p>
              <p className="text-[11px] text-muted-foreground">
                Grounded in this unit's live telemetry
              </p>
            </div>
            <div className="ml-auto flex items-center gap-1">
              <Button
                size="icon-sm"
                variant="ghost"
                title="Clear conversation"
                onClick={() => {
                  setMessages([]);
                  if (sessionId) void clearCopilotMessages({ data: { sessionId } });
                }}
              >
                <Eraser className="size-4" />
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={() => setOpen(false)}>
                <X className="size-4" />
              </Button>
            </div>
          </header>

          <Conversation className="flex-1">
            <ConversationContent className="gap-3">
              {messages.length === 0 && (
                <div className="space-y-2 py-4">
                  <p className="text-xs text-muted-foreground">
                    Ask about any bed. Answers cite the live vitals shown on the dashboard.
                  </p>
                  {PRESETS.map((p) => (
                    <button
                      key={p}
                      onClick={() => send(p)}
                      className="block w-full rounded-lg border border-border bg-surface/60 px-3 py-2 text-left text-xs hover:border-primary/50"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}

              {messages.map((m) => (
                <Message key={m.id} from={m.role}>
                  <MessageContent
                    className={
                      m.role === "user" ? "bg-primary text-primary-foreground" : "bg-transparent"
                    }
                  >

                    {m.parts.map((part, i) =>
                      part.type === "text" ? (
                        <MessageResponse key={i}>{part.text}</MessageResponse>
                      ) : null,
                    )}
                  </MessageContent>
                </Message>
              ))}

              {status === "submitted" && <Shimmer className="text-xs">Reviewing telemetry…</Shimmer>}
            </ConversationContent>
            <ConversationScrollButton />
          </Conversation>

          <div className="border-t border-border p-3">
            <PromptInput
              onSubmit={(_, e) => {
                e.preventDefault();
                send(input);
              }}
            >
              <PromptInputTextarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="e.g. Summarize Bed 02 and recommend next steps"
              />
              <PromptInputFooter className="justify-end">
                <PromptInputSubmit status={status} disabled={!input.trim()} />
              </PromptInputFooter>
            </PromptInput>
          </div>
        </aside>
      )}
    </>
  );
}
