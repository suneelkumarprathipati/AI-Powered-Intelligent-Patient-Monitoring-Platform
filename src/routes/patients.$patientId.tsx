import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { news2Score, riskAssessment, type Patient } from "@/lib/monitoring";
import { useMonitoring } from "@/lib/monitoring-store";
import { TopBar } from "@/components/monitoring/TopBar";
import { RiskBadge } from "@/components/monitoring/RiskBadge";
import { TriageQueue } from "@/components/monitoring/TriageQueue";

export const Route = createFileRoute("/patients/$patientId")({
  head: () => ({
    meta: [
      { title: "Patient Telemetry & AI Risk Detail — Vitalis ICU" },
      {
        name: "description",
        content:
          "Continuous waveform history, NEWS2 sub-scores and AI risk factor breakdown for a single monitored ICU patient.",
      },
      { property: "og:title", content: "Patient Telemetry & AI Risk Detail — Vitalis ICU" },
      {
        property: "og:description",
        content: "Per-patient vitals trends, NEWS2 sub-scores and explainable AI risk factors.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PatientDetail,
});

const CHANNELS = [
  { key: "hr", label: "Heart rate", unit: "bpm", color: "var(--vital-hr)" },
  { key: "spo2", label: "Oxygen saturation", unit: "%", color: "var(--vital-spo2)" },
  { key: "sbp", label: "Systolic BP", unit: "mmHg", color: "var(--vital-bp)" },
  { key: "rr", label: "Respiratory rate", unit: "/min", color: "var(--vital-rr)" },
] as const;

function PatientDetail() {
  const { patientId } = Route.useParams();
  const { patients, alerts } = useMonitoring();
  const patient = patients.find((p) => p.id === patientId);

  if (!patient) throw notFound();

  const risk = riskAssessment(patient);
  const { parts } = news2Score(patient.vitals);

  return (
    <div className="min-h-screen">
      <TopBar />
      <main className="mx-auto max-w-[1600px] space-y-5 px-4 py-6 md:px-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> Back to unit overview
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold">{patient.name}</h1>
            <p className="text-sm text-muted-foreground">
              Bed {patient.bed} · {patient.age}
              {patient.sex} · {patient.diagnosis}
            </p>
          </div>
          <div className="ml-auto">
            <RiskBadge risk={risk} size="lg" />
          </div>
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              {CHANNELS.map((c) => (
                <Trace key={c.key} patient={patient} channel={c} />
              ))}
            </div>

            <section className="panel p-5">
              <h2 className="text-sm font-semibold">Why this risk score?</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                NEWS2 total {risk.news2} / 18 → base {risk.news2 * 4} points, plus trend and
                demographic modifiers. Trend is currently <strong>{risk.trend}</strong>.
              </p>

              <div className="mt-4 space-y-2">
                {risk.factors.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    No contributing factors — all parameters within normal bands.
                  </p>
                )}
                {risk.factors.map((f) => (
                  <div key={f.label} className="flex items-center gap-3">
                    <span className="w-52 shrink-0 text-xs">{f.label}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.min(100, f.weight * 5)}%` }}
                      />
                    </div>
                    <span className="numeric w-10 text-right text-xs text-muted-foreground">
                      +{f.weight}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-5 grid grid-cols-5 gap-2 text-center">
                {Object.entries(parts).map(([k, score]) => (
                  <div key={k} className="rounded-lg bg-surface/70 p-2">
                    <p className="text-[10px] uppercase text-muted-foreground">{k}</p>
                    <p className="numeric text-base font-semibold">{score}</p>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">
                NEWS2 sub-scores (0-3 each) for respiratory rate, SpO₂, systolic BP, heart rate and
                temperature.
              </p>
            </section>
          </div>

          <TriageQueue alerts={alerts.filter((a) => a.patientId === patient.id && !a.resolved)} />
        </div>
      </main>
    </div>
  );
}

function Trace({
  patient,
  channel,
}: {
  patient: Patient;
  channel: (typeof CHANNELS)[number];
}) {
  const data = patient.history.map((v) => ({
    time: new Date(v.t).toLocaleTimeString([], { minute: "2-digit", second: "2-digit" }),
    value: v[channel.key],
  }));

  return (
    <section className="panel p-4">
      <div className="flex items-baseline justify-between">
        <h3 className="text-xs font-semibold text-muted-foreground">{channel.label}</h3>
        <p className="numeric text-xl font-semibold" style={{ color: channel.color }}>
          {patient.vitals[channel.key]}
          <span className="ml-1 text-[11px] font-normal text-muted-foreground">{channel.unit}</span>
        </p>
      </div>
      <div className="mt-2 h-40">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: -20 }}>
            <CartesianGrid stroke="var(--grid)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="time" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} minTickGap={40} />
            <YAxis
              tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
              domain={["dataMin - 4", "dataMax + 4"]}
            />
            <Tooltip
              contentStyle={{
                background: "var(--popover)",
                border: "1px solid var(--border)",
                borderRadius: 8,
                fontSize: 12,
              }}
            />
            <Line
              type="monotone"
              dataKey="value"
              stroke={channel.color}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
