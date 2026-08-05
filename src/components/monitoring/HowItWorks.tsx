import { Brain, Cpu, Database, Waves } from "lucide-react";

const STEPS = [
  {
    icon: Waves,
    title: "Sensor simulation",
    body: "Each bedside monitor emits a sample every 2 s. Values random-walk around the patient's own baseline, pulled back toward it, with occasional acute events scaled by that patient's instability factor.",
  },
  {
    icon: Cpu,
    title: "NEWS2 scoring",
    body: "Respiratory rate, SpO₂, systolic BP, heart rate and temperature are each banded 0-3 using the National Early Warning Score 2 table. The total (0-18) is a transparent severity number.",
  },
  {
    icon: Brain,
    title: "AI risk engine",
    body: "NEWS2 is scaled to ~0-72 points, then trend penalties are added: rising tachycardia (+8), falling SpO₂ (+12), falling BP (+10), age ≥ 70 (+5). Result is a 0-100 deterioration risk with named contributing factors — no black box.",
  },
  {
    icon: Database,
    title: "Alert & audit engine",
    body: "Threshold rules raise critical/warning alerts, deduplicated per patient + metric so the queue stays actionable. Acknowledge and resolve actions are RBAC-gated and written to an append-only audit trail.",
  },
];

/** Explains exactly how the numbers on screen are produced. */
export function HowItWorks() {
  return (
    <section className="panel p-5">
      <h2 className="font-display text-base font-semibold">How the platform works</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Every number on this dashboard is computed by inspectable code in{" "}
        <code className="numeric text-primary">src/lib/monitoring.ts</code>.
      </p>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((s) => (
          <article key={s.title} className="rounded-lg border border-border bg-surface/60 p-4">
            <s.icon className="size-4 text-primary" />
            <h3 className="mt-2 text-sm font-semibold">{s.title}</h3>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{s.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
