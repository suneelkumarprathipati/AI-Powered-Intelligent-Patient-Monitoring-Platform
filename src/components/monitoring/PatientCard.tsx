import { Link } from "@tanstack/react-router";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { riskAssessment, type Patient } from "@/lib/monitoring";
import { Sparkline } from "./Sparkline";
import { RiskBadge } from "./RiskBadge";

const VITALS = [
  { key: "hr", label: "HR", unit: "bpm", color: "var(--vital-hr)" },
  { key: "spo2", label: "SpO₂", unit: "%", color: "var(--vital-spo2)" },
  { key: "rr", label: "RR", unit: "/min", color: "var(--vital-rr)" },
  { key: "temp", label: "Temp", unit: "°C", color: "var(--vital-temp)" },
] as const;

export function PatientCard({ patient }: { patient: Patient }) {
  const risk = riskAssessment(patient);
  const v = patient.vitals;

  const TrendIcon =
    risk.trend === "rising" ? ArrowUpRight : risk.trend === "falling" ? ArrowDownRight : Minus;

  return (
    <Link
      to="/patients/$patientId"
      params={{ patientId: patient.id }}
      className="panel group block p-4 transition-colors hover:border-primary/40"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold">{patient.name}</p>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            Bed {patient.bed} · {patient.age}
            {patient.sex} · {patient.diagnosis}
          </p>
        </div>
        <RiskBadge risk={risk} />
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2">
        {VITALS.map((m) => (
          <div key={m.key} className="rounded-lg bg-surface/70 p-2">
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{m.label}</p>
            <p className="numeric text-lg font-semibold leading-tight" style={{ color: m.color }}>
              {m.key === "temp" ? v.temp.toFixed(1) : v[m.key]}
              <span className="ml-0.5 text-[10px] font-normal text-muted-foreground">{m.unit}</span>
            </p>
            <Sparkline data={patient.history} metric={m.key} color={m.color} height={28} />
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
        <span className="numeric">
          BP {v.sbp}/{v.dbp} mmHg · NEWS2 {risk.news2}
        </span>
        <span className="flex items-center gap-1">
          <TrendIcon className="size-3.5" />
          {risk.trend}
        </span>
      </div>
    </Link>
  );
}
