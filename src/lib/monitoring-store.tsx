/**
 * Client-side "realtime layer".
 *
 * In the reference monorepo this state arrives over Socket.IO from an Express
 * server that runs the sensor simulator, the risk engine and the alert engine.
 * Here the exact same engines (src/lib/monitoring.ts) run in the browser on a
 * 1s tick, so the UI contract is identical and the transport can be swapped for
 * a real websocket later without touching a single component.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  createPatients,
  createRng,
  deriveAlerts,
  riskAssessment,
  scenarioTarget,
  simulateVitals,
  TICK_MS,
  type Alert,
  type Patient,
  type Role,
  type ScenarioId,
} from "./monitoring";

const MAX_HISTORY = 120;
/** How many ticks a sandbox scenario stays active before recovery. */
const SCENARIO_TICKS = 60;

export type AuditEntry = {
  id: string;
  at: number;
  actor: Role;
  action: string;
  target: string;
};

type Store = {
  connected: boolean;
  paused: boolean;
  togglePaused: () => void;
  role: Role;
  setRole: (r: Role) => void;
  hospitalId: string;
  setHospitalId: (id: string) => void;
  patients: Patient[];
  alerts: Alert[];
  audit: AuditEntry[];
  lastTick: number;
  ticks: number;
  acknowledge: (id: string) => void;
  assign: (id: string, physician: string) => void;
  escalate: (id: string) => void;
  resolve: (id: string) => void;
  runScenario: (patientId: string, scenario: ScenarioId) => void;
};

const MonitoringContext = createContext<Store | null>(null);

export function MonitoringProvider({ children }: { children: ReactNode }) {
  // Seeded + deterministic, so the SSR HTML matches the first client render.
  const [patients, setPatients] = useState<Patient[]>(() => createPatients());
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [paused, setPaused] = useState(false);
  const [connected, setConnected] = useState(false);
  const [role, setRole] = useState<Role>("Physician");
  const [hospitalId, setHospitalId] = useState("h1");
  const [ticks, setTicks] = useState(0);
  const [lastTick, setLastTick] = useState(0);
  const roleRef = useRef(role);
  roleRef.current = role;
  // Live stream RNG — only ever used after mount, so it never affects SSR.
  const rngRef = useRef(createRng(987654321));

  useEffect(() => {
    setConnected(true);
    setLastTick(Date.now());
    return () => setConnected(false);
  }, []);

  useEffect(() => {
    if (paused) return;
    const rng = rngRef.current;
    const id = setInterval(() => {
      const now = Date.now();
      setPatients((prev) => {
        const next = prev.map((p) => {
          const scenarioTicks = Math.max(0, p.scenarioTicks - 1);
          const scenario = scenarioTicks === 0 ? "baseline" : p.scenario;
          const preset = scenarioTarget(p.baseline, scenario);
          const vitals = simulateVitals(
            p.vitals,
            preset.target,
            Math.max(p.instability, preset.instability),
            rng,
            now,
          );
          return {
            ...p,
            scenario,
            scenarioTicks,
            vitals,
            history: [...p.history, vitals].slice(-MAX_HISTORY),
          };
        });

        // Alert engine: only raise an alert when no open (unresolved) alert
        // exists for the same patient + metric. That dedupe rule is what keeps
        // the triage queue actionable instead of a wall of noise.
        setAlerts((current) => {
          const open = new Set(
            current.filter((a) => !a.resolved).map((a) => `${a.patientId}-${a.metric}`),
          );
          const fresh = next
            .flatMap((p) => deriveAlerts(p, riskAssessment(p).score))
            .filter((a) => !open.has(`${a.patientId}-${a.metric}`));
          if (fresh.length === 0) return current;
          return [...fresh, ...current].slice(0, 80);
        });

        return next;
      });
      setLastTick(now);
      setTicks((t) => t + 1);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [paused]);

  const log = useCallback((action: string, target: string) => {
    setAudit((prev) =>
      [
        {
          id: `${Date.now()}-${prev.length}`,
          at: Date.now(),
          actor: roleRef.current,
          action,
          target,
        },
        ...prev,
      ].slice(0, 60),
    );
  }, []);

  const patch = useCallback(
    (id: string, apply: (a: Alert) => Alert, describe: (a: Alert) => string) => {
      setAlerts((prev) =>
        prev.map((a) => {
          if (a.id !== id) return a;
          log(describe(a), `Bed ${a.bed} · ${a.message}`);
          return apply(a);
        }),
      );
    },
    [log],
  );

  const acknowledge = useCallback(
    (id: string) =>
      patch(
        id,
        (a) => ({ ...a, acknowledged: true, acknowledgedBy: roleRef.current }),
        () => "Acknowledged alert",
      ),
    [patch],
  );

  const assign = useCallback(
    (id: string, physician: string) =>
      patch(
        id,
        (a) => ({ ...a, assignedTo: physician, acknowledged: true }),
        () => `Assigned to ${physician}`,
      ),
    [patch],
  );

  const escalate = useCallback(
    (id: string) =>
      patch(
        id,
        (a) => ({ ...a, escalated: true, priority: "P1", acknowledged: true }),
        () => "Escalated triage to P1",
      ),
    [patch],
  );

  const resolve = useCallback(
    (id: string) =>
      patch(
        id,
        (a) => ({ ...a, resolved: true, acknowledged: true }),
        () => "Resolved alert",
      ),
    [patch],
  );

  const runScenario = useCallback(
    (patientId: string, scenario: ScenarioId) => {
      setPatients((prev) =>
        prev.map((p) =>
          p.id === patientId
            ? {
                ...p,
                scenario,
                scenarioTicks: scenario === "baseline" ? 0 : SCENARIO_TICKS,
              }
            : p,
        ),
      );
      const patient = patients.find((p) => p.id === patientId);
      log(`Simulator scenario: ${scenario}`, patient ? `Bed ${patient.bed}` : patientId);
    },
    [log, patients],
  );

  const value = useMemo<Store>(
    () => ({
      connected,
      paused,
      togglePaused: () => setPaused((p) => !p),
      role,
      setRole,
      hospitalId,
      setHospitalId,
      patients,
      alerts,
      audit,
      lastTick,
      ticks,
      acknowledge,
      assign,
      escalate,
      resolve,
      runScenario,
    }),
    [
      connected,
      paused,
      role,
      hospitalId,
      patients,
      alerts,
      audit,
      lastTick,
      ticks,
      acknowledge,
      assign,
      escalate,
      resolve,
      runScenario,
    ],
  );

  return <MonitoringContext.Provider value={value}>{children}</MonitoringContext.Provider>;
}

export function useMonitoring() {
  const ctx = useContext(MonitoringContext);
  if (!ctx) throw new Error("useMonitoring must be used inside <MonitoringProvider>");
  return ctx;
}

/* ------------------------------------------------------------------ */
/* RBAC                                                                */
/* ------------------------------------------------------------------ */

/** Viewers are read-only; everyone else may work the triage queue. */
export function canActOnAlerts(role: Role) {
  return role !== "Viewer";
}

/** Only clinicians and admins may drive the sensor simulator sandbox. */
export function canRunScenarios(role: Role) {
  return role === "Admin" || role === "Physician";
}
