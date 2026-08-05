import { createFileRoute } from "@tanstack/react-router";
import { Activity, HeartPulse, Siren, Users } from "lucide-react";

import { HOSPITALS, riskAssessment } from "@/lib/monitoring";
import { useMonitoring } from "@/lib/monitoring-store";
import { TopBar } from "@/components/monitoring/TopBar";
import { PatientCard } from "@/components/monitoring/PatientCard";
import { TriageQueue } from "@/components/monitoring/TriageQueue";
import { SandboxPanel } from "@/components/monitoring/SandboxPanel";
import { CommandPalette } from "@/components/monitoring/CommandPalette";
import { CopilotDrawer } from "@/components/monitoring/CopilotDrawer";
import { AuditTrail } from "@/components/monitoring/AuditTrail";
import { StatCard } from "@/components/monitoring/StatCard";
import { HowItWorks } from "@/components/monitoring/HowItWorks";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vitalis ICU — Real-Time AI Patient Monitoring Dashboard" },
      {
        name: "description",
        content:
          "Live ICU dashboard streaming heart rate, SpO₂, blood pressure, temperature and respiratory rate with NEWS2-based AI risk scoring and an alert escalation queue.",
      },
      { property: "og:title", content: "Vitalis ICU — Real-Time AI Patient Monitoring" },
      {
        property: "og:description",
        content:
          "Multi-patient ICU telemetry, transparent AI deterioration risk scoring, alert workflows and audit logging.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { patients, alerts, hospitalId } = useMonitoring();

  const hospital = HOSPITALS.find((h) => h.id === hospitalId)!;
  const roster = patients.filter((p) => p.hospitalId === hospitalId);
  const risks = roster.map((p) => ({ patient: p, risk: riskAssessment(p) }));
  const sorted = [...risks].sort((a, b) => b.risk.score - a.risk.score);

  const openAlerts = alerts.filter(
    (a) => !a.resolved && roster.some((p) => p.id === a.patientId),
  );
  const criticalCount = risks.filter((r) => r.risk.level === "Critical").length;
  const avgRisk = risks.length
    ? Math.round(risks.reduce((s, r) => s + r.risk.score, 0) / risks.length)
    : 0;

  return (
    <div className="min-h-screen">
      <TopBar />

      <main className="mx-auto max-w-[1600px] space-y-5 px-4 py-6 md:px-6">
        <div>
          <h1 className="font-display text-2xl font-semibold">{hospital.name}</h1>
          <p className="text-sm text-muted-foreground">
            {hospital.unit} · {roster.length} monitored beds · telemetry refreshes every 2 seconds
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard icon={Users} label="Monitored patients" value={roster.length} hint="Active beds" />
          <StatCard
            icon={Siren}
            label="Open alerts"
            value={openAlerts.length}
            hint={`${openAlerts.filter((a) => a.severity === "critical").length} critical`}
            token="warning"
          />
          <StatCard
            icon={HeartPulse}
            label="Critical risk"
            value={criticalCount}
            hint="AI risk ≥ 70"
            token="critical"
          />
          <StatCard
            icon={Activity}
            label="Mean unit risk"
            value={avgRisk}
            hint="0-100 deterioration index"
            token="ok"
          />
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-muted-foreground">
              Patients — ordered by AI risk
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              {sorted.map(({ patient }) => (
                <PatientCard key={patient.id} patient={patient} />
              ))}
            </div>
          </section>

          <div className="space-y-5 self-start">
            <TriageQueue alerts={openAlerts} />
            <AuditTrail />
          </div>
        </div>

        <SandboxPanel roster={roster} />

        <HowItWorks />
      </main>

      <CommandPalette />
      <CopilotDrawer />
    </div>
  );
}
