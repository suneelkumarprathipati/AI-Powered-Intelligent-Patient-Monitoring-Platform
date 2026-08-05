/**
 * Core domain logic for the ICU monitoring platform.
 *
 * Everything in this file is pure and framework-free, so it reads like the
 * `packages/types` + `apps/server/simulator` packages of the reference
 * monorepo and can be lifted onto a Node/Socket.IO backend unchanged.
 *
 *  - `Vitals`         : one sample of a patient's physiological signals
 *  - `simulateVitals` : sensor simulation engine (seeded random walk)
 *  - `news2Score`     : National Early Warning Score 2
 *  - `sofaScore`      : simplified SOFA organ-failure score
 *  - `riskAssessment` : explainable risk engine -> 0-100 + contributing factors
 *  - `deriveAlerts`   : threshold breaches -> P1..P4 triage alerts
 *
 * Randomness is *seeded* (see `createRng`) so the first render is identical on
 * the server and in the browser — no hydration mismatch, no layout shift.
 */

export type Role = "Admin" | "Physician" | "Nurse" | "Viewer";

export type Hospital = { id: string; name: string; unit: string };

export type Vitals = {
  /** beats per minute */
  hr: number;
  /** peripheral oxygen saturation, % */
  spo2: number;
  /** systolic blood pressure, mmHg */
  sbp: number;
  /** diastolic blood pressure, mmHg */
  dbp: number;
  /** body temperature, °C */
  temp: number;
  /** respiratory rate, breaths per minute */
  rr: number;
  /** epoch ms of the sample */
  t: number;
};

/** Developer-sandbox scenarios the simulator can be driven into. */
export type ScenarioId = "baseline" | "sepsis" | "bradycardia";

export const SCENARIOS: { id: ScenarioId; label: string; description: string }[] = [
  {
    id: "baseline",
    label: "Normal baseline",
    description: "Each bed drifts around its own physiological baseline.",
  },
  {
    id: "sepsis",
    label: "Sudden sepsis / decompensation",
    description: "Tachycardia, fever, tachypnoea and a falling MAP over ~60s.",
  },
  {
    id: "bradycardia",
    label: "Bradycardia / cardiac event",
    description: "Heart rate and blood pressure collapse; SpO₂ follows.",
  },
];

export type Patient = {
  id: string;
  name: string;
  age: number;
  sex: "M" | "F";
  bed: string;
  hospitalId: string;
  /** admission cause */
  diagnosis: string;
  /** the patient's own "normal" — the simulator drifts toward this */
  baseline: Omit<Vitals, "t">;
  /** how unstable this patient is (0 = stable, 1 = crashing) */
  instability: number;
  /** active sandbox scenario */
  scenario: ScenarioId;
  /** ticks remaining on the active scenario (0 = back to baseline) */
  scenarioTicks: number;
  vitals: Vitals;
  history: Vitals[];
};

export type Severity = "critical" | "warning" | "info";
/** Triage priority: P1 = life threatening ... P4 = informational. */
export type Priority = "P1" | "P2" | "P3" | "P4";

export type Alert = {
  id: string;
  patientId: string;
  patientName: string;
  bed: string;
  severity: Severity;
  priority: Priority;
  message: string;
  metric: keyof Omit<Vitals, "t">;
  value: number;
  createdAt: number;
  acknowledged: boolean;
  acknowledgedBy?: Role;
  assignedTo?: string;
  escalated?: boolean;
  resolved: boolean;
};

export const HOSPITALS: Hospital[] = [
  { id: "h1", name: "General Hospital", unit: "ICU · Ward 3" },
  { id: "h2", name: "Riverside Medical", unit: "CCU · Ward C" },
];

export const PHYSICIANS = [
  "Dr. Alvarez (Intensivist)",
  "Dr. Baumann (Cardiology)",
  "Dr. Chowdhury (Pulmonology)",
  "Dr. Silva (Rapid Response)",
];

/* ------------------------------------------------------------------ */
/* Deterministic RNG                                                   */
/* ------------------------------------------------------------------ */

/** mulberry32 — tiny, fast, seeded PRNG so SSR and CSR agree. */
export function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/* Seed data                                                           */
/* ------------------------------------------------------------------ */

type Seed = Omit<Patient, "id" | "vitals" | "history" | "scenario" | "scenarioTicks">;

const SEEDS: Seed[] = [
  {
    name: "Amara Okafor",
    age: 64,
    sex: "F",
    bed: "01",
    hospitalId: "h1",
    diagnosis: "Post-op CABG",
    instability: 0.2,
    baseline: { hr: 78, spo2: 97, sbp: 122, dbp: 76, temp: 36.8, rr: 15 },
  },
  {
    name: "Daniel Reyes",
    age: 71,
    sex: "M",
    bed: "02",
    hospitalId: "h1",
    diagnosis: "Septic shock",
    instability: 0.85,
    baseline: { hr: 118, spo2: 91, sbp: 92, dbp: 58, temp: 38.9, rr: 26 },
  },
  {
    name: "Mei Lin Chen",
    age: 55,
    sex: "F",
    bed: "03",
    hospitalId: "h1",
    diagnosis: "COPD exacerbation",
    instability: 0.55,
    baseline: { hr: 96, spo2: 93, sbp: 134, dbp: 82, temp: 37.4, rr: 23 },
  },
  {
    name: "Tobias Brandt",
    age: 43,
    sex: "M",
    bed: "04",
    hospitalId: "h1",
    diagnosis: "Traumatic brain injury",
    instability: 0.45,
    baseline: { hr: 62, spo2: 96, sbp: 148, dbp: 88, temp: 37.1, rr: 13 },
  },
  {
    name: "Priya Nair",
    age: 33,
    sex: "F",
    bed: "05",
    hospitalId: "h1",
    diagnosis: "Severe pre-eclampsia",
    instability: 0.35,
    baseline: { hr: 88, spo2: 98, sbp: 158, dbp: 96, temp: 36.9, rr: 17 },
  },
  {
    name: "Owen Fitzgerald",
    age: 58,
    sex: "M",
    bed: "06",
    hospitalId: "h1",
    diagnosis: "Pneumonia, observation",
    instability: 0.15,
    baseline: { hr: 74, spo2: 96, sbp: 126, dbp: 78, temp: 37.0, rr: 16 },
  },
  {
    name: "Walter Novak",
    age: 79,
    sex: "M",
    bed: "C-11",
    hospitalId: "h2",
    diagnosis: "Acute MI",
    instability: 0.7,
    baseline: { hr: 104, spo2: 94, sbp: 104, dbp: 64, temp: 36.5, rr: 21 },
  },
  {
    name: "Sofia Marchetti",
    age: 27,
    sex: "F",
    bed: "C-12",
    hospitalId: "h2",
    diagnosis: "Diabetic ketoacidosis",
    instability: 0.5,
    baseline: { hr: 112, spo2: 97, sbp: 108, dbp: 66, temp: 36.4, rr: 24 },
  },
];

export const TICK_MS = 1000;

/**
 * Build the initial roster with a pre-filled history.
 * Deterministic: same seed in, same numbers out (server === client).
 */
export function createPatients(now = 0): Patient[] {
  const rng = createRng(20240517);
  return SEEDS.map((seed, i) => {
    const history: Vitals[] = [];
    let last: Vitals = { ...seed.baseline, t: now - 60 * TICK_MS };
    for (let k = 0; k < 60; k++) {
      last = simulateVitals(last, seed.baseline, seed.instability, rng, now - (60 - k) * TICK_MS);
      history.push(last);
    }
    return {
      id: `p${i + 1}`,
      ...seed,
      scenario: "baseline" as const,
      scenarioTicks: 0,
      vitals: last,
      history,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Sensor simulation engine                                            */
/* ------------------------------------------------------------------ */

/** Nudge a value toward its target while adding bounded noise. */
function walk(current: number, target: number, noise: number, rng: () => number, pull = 0.1) {
  return current + (target - current) * pull + (rng() - 0.5) * noise * 2;
}

/** Scenario presets shift the *target* the simulator walks toward. */
export function scenarioTarget(
  baseline: Omit<Vitals, "t">,
  scenario: ScenarioId,
): { target: Omit<Vitals, "t">; instability: number } {
  if (scenario === "sepsis") {
    return {
      target: {
        hr: baseline.hr + 45,
        spo2: baseline.spo2 - 7,
        sbp: baseline.sbp - 35,
        dbp: baseline.dbp - 22,
        temp: baseline.temp + 2.1,
        rr: baseline.rr + 12,
      },
      instability: 0.9,
    };
  }
  if (scenario === "bradycardia") {
    return {
      target: {
        hr: 36,
        spo2: baseline.spo2 - 9,
        sbp: 78,
        dbp: 48,
        temp: baseline.temp - 0.6,
        rr: Math.max(8, baseline.rr - 5),
      },
      instability: 0.95,
    };
  }
  return { target: baseline, instability: 0 };
}

/**
 * Produce the next vitals sample. Unstable patients get larger noise and an
 * occasional "event" (a sudden desaturation / tachycardia burst).
 */
export function simulateVitals(
  prev: Vitals,
  target: Omit<Vitals, "t">,
  instability: number,
  rng: () => number,
  t: number,
): Vitals {
  const k = 0.5 + instability * 2.5;
  const event = rng() < instability * 0.03;

  const next = {
    hr: walk(prev.hr, target.hr, 1.6 * k, rng) + (event ? (rng() - 0.3) * 18 : 0),
    spo2: walk(prev.spo2, target.spo2, 0.4 * k, rng) - (event ? rng() * 5 : 0),
    sbp: walk(prev.sbp, target.sbp, 1.9 * k, rng) - (event ? rng() * 12 : 0),
    dbp: walk(prev.dbp, target.dbp, 1.3 * k, rng),
    temp: walk(prev.temp, target.temp, 0.05 * k, rng),
    rr: walk(prev.rr, target.rr, 0.7 * k, rng) + (event ? rng() * 5 : 0),
  };

  return {
    hr: clamp(round(next.hr), 25, 210),
    spo2: clamp(round(next.spo2), 60, 100),
    sbp: clamp(round(next.sbp), 55, 220),
    dbp: clamp(round(next.dbp), 30, 130),
    temp: clamp(round(next.temp, 1), 33, 42),
    rr: clamp(round(next.rr), 5, 48),
    t,
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round = (v: number, digits = 0) => {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
};

/** Mean arterial pressure — the perfusion number SOFA cares about. */
export const map = (v: Vitals) => Math.round((v.sbp + 2 * v.dbp) / 3);

/* ------------------------------------------------------------------ */
/* Scoring: NEWS2                                                      */
/* ------------------------------------------------------------------ */

/** Each sub-score is 0-3; the total (0-18 here) drives escalation. */
export function news2Score(v: Vitals) {
  const rr = band(v.rr, [
    [8, 3],
    [11, 1],
    [20, 0],
    [24, 2],
    [Infinity, 3],
  ]);
  const spo2 = band(-v.spo2, [
    [-95, 0],
    [-94, 1],
    [-92, 2],
    [Infinity, 3],
  ]);
  const sbp = band(v.sbp, [
    [90, 3],
    [100, 2],
    [110, 1],
    [219, 0],
    [Infinity, 3],
  ]);
  const hr = band(v.hr, [
    [40, 3],
    [50, 1],
    [90, 0],
    [110, 1],
    [130, 2],
    [Infinity, 3],
  ]);
  const temp = band(v.temp, [
    [35, 3],
    [36, 1],
    [38, 0],
    [39, 1],
    [Infinity, 2],
  ]);

  return { total: rr + spo2 + sbp + hr + temp, parts: { rr, spo2, sbp, hr, temp } };
}

function band(value: number, table: [number, number][]) {
  for (const [max, score] of table) if (value <= max) return score;
  return 0;
}

/* ------------------------------------------------------------------ */
/* Scoring: simplified SOFA                                            */
/* ------------------------------------------------------------------ */

/**
 * SOFA normally needs labs (PaO₂/FiO₂, platelets, bilirubin, creatinine, GCS).
 * With bedside telemetry only, we score the two organ systems we can observe —
 * respiration (SpO₂ proxy) and cardiovascular (MAP) — plus a tachypnoea and
 * temperature-derangement surrogate. Range 0-12, higher is worse.
 */
export function sofaScore(v: Vitals) {
  const respiration = band(-v.spo2, [
    [-96, 0],
    [-94, 1],
    [-91, 2],
    [-87, 3],
    [Infinity, 4],
  ]);
  const m = map(v);
  const cardiovascular = band(m, [
    [55, 4],
    [62, 3],
    [70, 2],
    [78, 1],
    [Infinity, 0],
  ]);
  const ventilation = band(v.rr, [
    [8, 2],
    [24, 0],
    [30, 1],
    [Infinity, 2],
  ]);
  const thermoregulation = v.temp >= 39.5 || v.temp <= 35 ? 2 : v.temp >= 38.3 ? 1 : 0;

  const total = respiration + cardiovascular + ventilation + thermoregulation;
  return { total, parts: { respiration, cardiovascular, ventilation, thermoregulation } };
}

/* ------------------------------------------------------------------ */
/* Risk engine                                                         */
/* ------------------------------------------------------------------ */

export type RiskLevel = "Stable" | "Moderate" | "High" | "Critical";

export type Risk = {
  /** 0-100 deterioration risk within the next 6 hours */
  score: number;
  level: RiskLevel;
  news2: number;
  sofa: number;
  factors: { label: string; weight: number }[];
  trend: "rising" | "falling" | "steady";
};

/**
 * Blends point-in-time severity (NEWS2 + SOFA) with the slope of the recent
 * history. Every contribution is returned as a labelled weight, so the score is
 * fully inspectable — no black box.
 */
export function riskAssessment(patient: Patient): Risk {
  const { vitals, history } = patient;
  const { total, parts } = news2Score(vitals);
  const sofa = sofaScore(vitals);

  const window = history.slice(-20);
  const older = window.slice(0, Math.max(1, Math.floor(window.length / 2)));
  const recent = window.slice(Math.floor(window.length / 2));
  const avg = (xs: Vitals[], key: keyof Omit<Vitals, "t">) =>
    xs.reduce((s, x) => s + x[key], 0) / Math.max(1, xs.length);

  const hrSlope = avg(recent, "hr") - avg(older, "hr");
  const spo2Slope = avg(recent, "spo2") - avg(older, "spo2");
  const sbpSlope = avg(recent, "sbp") - avg(older, "sbp");

  let score = total * 3.4 + sofa.total * 2;
  const factors: { label: string; weight: number }[] = [];
  const push = (label: string, weight: number) => {
    if (weight > 0) factors.push({ label, weight: Math.round(weight) });
  };

  push("Respiratory rate", parts.rr * 3.4);
  push("Oxygen saturation", parts.spo2 * 3.4);
  push("Blood pressure", parts.sbp * 3.4);
  push("Heart rate", parts.hr * 3.4);
  push("Temperature", parts.temp * 3.4);
  push("Organ dysfunction (SOFA)", sofa.total * 2);

  if (hrSlope > 4) {
    score += 8;
    push("Rising tachycardia trend", 8);
  }
  if (spo2Slope < -1.5) {
    score += 12;
    push("Falling SpO₂ trend", 12);
  }
  if (sbpSlope < -6) {
    score += 10;
    push("Falling blood pressure trend", 10);
  }
  if (patient.age >= 70) {
    score += 5;
    push("Age ≥ 70", 5);
  }

  score = clamp(Math.round(score), 0, 100);

  const level: RiskLevel =
    score >= 70 ? "Critical" : score >= 45 ? "High" : score >= 25 ? "Moderate" : "Stable";

  const trend: Risk["trend"] =
    spo2Slope < -0.8 || hrSlope > 3
      ? "rising"
      : spo2Slope > 0.8 && hrSlope < -3
        ? "falling"
        : "steady";

  factors.sort((a, b) => b.weight - a.weight);
  return { score, level, news2: total, sofa: sofa.total, factors: factors.slice(0, 5), trend };
}

/* ------------------------------------------------------------------ */
/* Alert engine                                                        */
/* ------------------------------------------------------------------ */

type Rule = {
  metric: keyof Omit<Vitals, "t">;
  test: (v: Vitals) => Severity | null;
  message: (v: Vitals) => string;
  /** clinical danger band used for the card alarm indicator */
  danger: (v: Vitals) => boolean;
};

export const ALERT_RULES: Rule[] = [
  {
    metric: "spo2",
    test: (v) => (v.spo2 < 88 ? "critical" : v.spo2 < 92 ? "warning" : null),
    message: (v) => `SpO₂ ${v.spo2}% — hypoxaemia`,
    danger: (v) => v.spo2 < 92,
  },
  {
    metric: "hr",
    test: (v) => (v.hr > 140 || v.hr < 40 ? "critical" : v.hr > 120 || v.hr < 50 ? "warning" : null),
    message: (v) => `Heart rate ${v.hr} bpm out of range`,
    danger: (v) => v.hr > 120 || v.hr < 50,
  },
  {
    metric: "sbp",
    test: (v) => (v.sbp < 85 ? "critical" : v.sbp < 95 || v.sbp > 180 ? "warning" : null),
    message: (v) => `Systolic BP ${v.sbp} mmHg out of range`,
    danger: (v) => v.sbp < 95 || v.sbp > 180,
  },
  {
    metric: "rr",
    test: (v) => (v.rr > 30 || v.rr < 8 ? "critical" : v.rr > 24 ? "warning" : null),
    message: (v) => `Respiratory rate ${v.rr} /min out of range`,
    danger: (v) => v.rr > 24 || v.rr < 10,
  },
  {
    metric: "temp",
    test: (v) => (v.temp > 39.5 || v.temp < 35 ? "critical" : v.temp > 38.3 ? "warning" : null),
    message: (v) => `Temperature ${v.temp.toFixed(1)} °C out of range`,
    danger: (v) => v.temp > 38.3 || v.temp < 35.5,
  },
];

/** Which telemetry channels are currently in a danger band. */
export function dangerChannels(v: Vitals) {
  return new Set(ALERT_RULES.filter((r) => r.danger(v)).map((r) => r.metric));
}

/** P1 for life-threatening breaches, P2/P3 for warnings, P4 informational. */
export function priorityFor(severity: Severity, risk: number): Priority {
  if (severity === "critical") return "P1";
  if (severity === "warning") return risk >= 55 ? "P2" : "P3";
  return "P4";
}

export const PRIORITY_META: Record<
  Priority,
  { label: string; token: string; description: string }
> = {
  P1: { label: "P1", token: "critical", description: "Life threatening — respond now" },
  P2: { label: "P2", token: "warning", description: "Urgent — review within 5 min" },
  P3: { label: "P3", token: "caution", description: "Monitor — review within 30 min" },
  P4: { label: "P4", token: "ok", description: "Informational" },
};

/** Evaluate all rules for a patient and return newly triggered alerts. */
export function deriveAlerts(patient: Patient, riskScore: number): Alert[] {
  const out: Alert[] = [];
  for (const rule of ALERT_RULES) {
    const severity = rule.test(patient.vitals);
    if (!severity) continue;
    out.push({
      id: `${patient.id}-${rule.metric}-${patient.vitals.t}`,
      patientId: patient.id,
      patientName: patient.name,
      bed: patient.bed,
      severity,
      priority: priorityFor(severity, riskScore),
      metric: rule.metric,
      value: patient.vitals[rule.metric],
      message: rule.message(patient.vitals),
      createdAt: patient.vitals.t,
      acknowledged: false,
      resolved: false,
    });
  }
  return out;
}

export const PRIORITY_ORDER: Record<Priority, number> = { P1: 0, P2: 1, P3: 2, P4: 3 };

export const RISK_TOKEN: Record<RiskLevel, string> = {
  Critical: "critical",
  High: "warning",
  Moderate: "caution",
  Stable: "ok",
};

export function timeAgo(t: number, now: number) {
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  return `${Math.floor(m / 60)}h ago`;
}

/** Compact, model-friendly snapshot of the unit — used by the AI copilot. */
export function clinicalSnapshot(patients: Patient[], alerts: Alert[]) {
  const beds = patients.map((p) => {
    const r = riskAssessment(p);
    const v = p.vitals;
    return {
      bed: p.bed,
      name: p.name,
      age: p.age,
      sex: p.sex,
      admissionCause: p.diagnosis,
      vitals: {
        hr: v.hr,
        spo2: v.spo2,
        bp: `${v.sbp}/${v.dbp}`,
        map: map(v),
        rr: v.rr,
        tempC: v.temp,
      },
      news2: r.news2,
      sofa: r.sofa,
      riskScore: r.score,
      riskLevel: r.level,
      trend: r.trend,
      topFactors: r.factors.map((f) => `${f.label} (+${f.weight})`),
    };
  });
  const open = alerts
    .filter((a) => !a.resolved)
    .map((a) => ({ bed: a.bed, priority: a.priority, message: a.message }));
  return { beds, openAlerts: open };
}
