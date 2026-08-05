import { FlaskConical, Lock } from "lucide-react";

import { SCENARIOS, type Patient } from "@/lib/monitoring";
import { canRunScenarios, useMonitoring } from "@/lib/monitoring-store";
import { Button } from "@/components/ui/button";

/**
 * Developer sandbox: drive any bed into a clinical scenario so the risk engine
 * and triage queue can be exercised on demand.
 */
export function SandboxPanel({ roster }: { roster: Patient[] }) {
  const { runScenario, role } = useMonitoring();
  const allowed = canRunScenarios(role);

  return (
    <section className="panel p-4">
      <header className="flex items-center gap-2">
        <FlaskConical className="size-4 text-primary" />
        <h2 className="text-sm font-semibold">Simulator sandbox</h2>
        {!allowed && (
          <span className="ml-auto flex items-center gap-1 text-[11px] text-muted-foreground">
            <Lock className="size-3" /> Admin / Physician only
          </span>
        )}
      </header>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Inject a scenario into a bed. It runs for ~60 telemetry ticks, then the patient recovers
        toward baseline.
      </p>

      <div className="mt-3 grid gap-2 md:grid-cols-3">
        {SCENARIOS.filter((s) => s.id !== "baseline").map((s) => (
          <article key={s.id} className="rounded-lg border border-border bg-surface/60 p-3">
            <h3 className="text-xs font-semibold">{s.label}</h3>
            <p className="mt-1 text-[11px] text-muted-foreground">{s.description}</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {roster.map((p) => (
                <Button
                  key={p.id}
                  size="sm"
                  variant="secondary"
                  disabled={!allowed}
                  className="numeric h-6 px-2 text-[10px]"
                  onClick={() => runScenario(p.id, s.id)}
                >
                  Bed {p.bed}
                </Button>
              ))}
            </div>
          </article>
        ))}

        <article className="rounded-lg border border-border bg-surface/60 p-3">
          <h3 className="text-xs font-semibold">Normal baseline</h3>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Cancel any active scenario and return the bed to its own physiological baseline.
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {roster.map((p) => (
              <Button
                key={p.id}
                size="sm"
                variant="outline"
                disabled={!allowed}
                className="numeric h-6 px-2 text-[10px]"
                onClick={() => runScenario(p.id, "baseline")}
              >
                Bed {p.bed}
              </Button>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}
