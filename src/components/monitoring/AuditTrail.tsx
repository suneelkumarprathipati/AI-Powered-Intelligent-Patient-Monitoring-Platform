import { ScrollText } from "lucide-react";

import { timeAgo } from "@/lib/monitoring";
import { useMonitoring } from "@/lib/monitoring-store";

/** Immutable, append-only trail of clinician actions (compliance view). */
export function AuditTrail() {
  const { audit, lastTick } = useMonitoring();

  return (
    <section className="panel">
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <ScrollText className="size-4 text-primary" />
        <h2 className="text-sm font-semibold">Audit log</h2>
      </header>
      <ul className="max-h-56 space-y-2 overflow-y-auto p-3 text-[11px]">
        {audit.length === 0 && (
          <li className="py-4 text-center text-muted-foreground">
            Actions you take on alerts are recorded here.
          </li>
        )}
        {audit.map((e) => (
          <li key={e.id} className="flex gap-2 border-b border-border/60 pb-2 last:border-0">
            <span className="numeric shrink-0 text-muted-foreground">{timeAgo(e.at, lastTick)}</span>
            <span className="min-w-0">
              <span className="font-medium text-primary">{e.actor}</span> {e.action.toLowerCase()} —{" "}
              <span className="text-muted-foreground">{e.target}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
