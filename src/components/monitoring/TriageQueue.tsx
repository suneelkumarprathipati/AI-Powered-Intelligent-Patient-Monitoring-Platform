import { useState } from "react";
import { AlertTriangle, BellRing, Check, Lock, ShieldAlert } from "lucide-react";

import {
  PRIORITY_META,
  PRIORITY_ORDER,
  timeAgo,
  type Alert,
  type Priority,
} from "@/lib/monitoring";
import { canActOnAlerts, useMonitoring } from "@/lib/monitoring-store";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AlertActionDialog } from "./AlertActionDialog";

const FILTERS: (Priority | "ALL")[] = ["ALL", "P1", "P2", "P3", "P4"];

/** Triage queue: P1 (critical) → P4 (informational) with a workflow modal. */
export function TriageQueue({ alerts }: { alerts: Alert[] }) {
  const { acknowledge, role, lastTick } = useMonitoring();
  const [filter, setFilter] = useState<Priority | "ALL">("ALL");
  const [active, setActive] = useState<Alert | null>(null);
  const canAct = canActOnAlerts(role);

  const open = [...alerts]
    .filter((a) => !a.resolved)
    .filter((a) => filter === "ALL" || a.priority === filter)
    .sort(
      (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || b.createdAt - a.createdAt,
    );

  return (
    <section className="panel flex flex-col">
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <BellRing className="size-4 text-warning" />
        <h2 className="text-sm font-semibold">Triage queue</h2>
        <span className="numeric ml-auto rounded-full bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground">
          {open.length} open
        </span>
      </header>

      <div className="flex gap-1 border-b border-border px-3 py-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`numeric rounded-md px-2 py-1 text-[11px] transition-colors ${
              filter === f
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-secondary"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <ScrollArea className="h-[380px]">
        <div className="space-y-2 p-3">
          {open.length === 0 && (
            <p className="px-1 py-6 text-center text-xs text-muted-foreground">
              Queue clear. All monitored patients are within threshold.
            </p>
          )}

          {open.map((a) => {
            const meta = PRIORITY_META[a.priority];
            return (
              <article
                key={a.id}
                className="rounded-lg border p-3"
                style={{
                  borderColor: `color-mix(in oklch, var(--${meta.token}) 30%, transparent)`,
                  backgroundColor: `color-mix(in oklch, var(--${meta.token}) 8%, transparent)`,
                }}
              >
                <div className="flex items-start gap-2">
                  <span
                    className="numeric mt-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: `var(--${meta.token})`,
                      color: `var(--${meta.token}-foreground)`,
                    }}
                    title={meta.description}
                  >
                    {a.priority}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium">{a.message}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Bed {a.bed} · {a.patientName} · {timeAgo(a.createdAt, lastTick)}
                      {a.assignedTo && ` · ${a.assignedTo}`}
                      {a.escalated && " · escalated"}
                      {a.acknowledged && !a.assignedTo && " · acknowledged"}
                    </p>
                  </div>
                  {a.escalated ? (
                    <ShieldAlert className="size-4 text-critical" />
                  ) : (
                    <AlertTriangle className="size-4" style={{ color: `var(--${meta.token})` }} />
                  )}
                </div>

                <div className="mt-2 flex gap-2">
                  {!canAct ? (
                    <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Lock className="size-3" /> Read-only role
                    </span>
                  ) : (
                    <>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="h-7 gap-1 text-[11px]"
                        disabled={a.acknowledged}
                        onClick={() => acknowledge(a.id)}
                      >
                        <Check className="size-3" /> Acknowledge
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-[11px]"
                        onClick={() => setActive(a)}
                      >
                        Workflow…
                      </Button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </ScrollArea>

      <AlertActionDialog alert={active} onOpenChange={(o) => !o && setActive(null)} />
    </section>
  );
}
