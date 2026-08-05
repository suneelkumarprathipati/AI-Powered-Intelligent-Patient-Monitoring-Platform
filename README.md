# Vitalis ICU — AI-Powered Intelligent Patient Monitoring Platform

An enterprise-grade ICU monitoring platform: real-time telemetry for six beds, NEWS2 + SOFA
risk scoring, a P1–P4 triage queue with clinician workflows, a scenario simulator, and an
embedded AI Clinical Assistant grounded in the live unit snapshot.

> ⚠️ Demo / educational software. Not a medical device. Do not use for clinical decisions.

---

## 1. System architecture

```mermaid
flowchart LR
  B[Browser<br/>React 19 + TanStack Router] -->|SSR + hydration| S[TanStack Start server<br/>Cloudflare Workers runtime]
  B -->|1 Hz tick| SIM[Sensor Simulator<br/>seeded PRNG, in-memory store]
  B -->|POST /api/chat<br/>SSE stream| API[Server route handler]
  API --> AIG[Lovable AI Gateway<br/>Gemini / GPT models]
  API --> DB[(Postgres — Lovable Cloud<br/>copilot_messages)]
  S --> DB
  subgraph Production
    S
    API
    DB
  end
```

In the reference monorepo design this maps to: Browser → Next.js/TanStack web app →
WebSocket gateway → Node API → Postgres. In this deployment the WebSocket gateway is
replaced by a deterministic in-browser sensor simulator, and the Node API by TanStack
server routes/functions.

## 2. Directory breakdown

| Path | Purpose |
| --- | --- |
| `src/routes/` | File-based routes. `index.tsx` (dashboard), `patients.$patientId.tsx` (bed detail), `docs.tsx` (in-app docs), `api/chat.ts` (streaming AI endpoint) |
| `src/components/monitoring/` | Domain UI: `TopBar`, `PatientCard`, `Sparkline`, `RiskBadge`, `TriageQueue`, `AlertActionDialog`, `CommandPalette`, `SandboxPanel`, `CopilotDrawer`, `AuditTrail`, `StatCard`, `HowItWorks` |
| `src/components/ai-elements/` | Chat primitives: conversation, message, prompt input, shimmer |
| `src/components/ui/` | shadcn/ui design-system primitives |
| `src/lib/monitoring.ts` | Domain core: types, seeded PRNG simulator, NEWS2, SOFA, risk engine, alert derivation, P1–P4 mapping |
| `src/lib/monitoring-store.tsx` | React context: 1 Hz tick loop, alert dedupe, RBAC actions, audit log |
| `src/lib/copilot.functions.ts` | Server functions to load/clear AI transcripts |
| `src/lib/ai-gateway.server.ts` | AI Gateway provider config (server-only) |
| `src/integrations/supabase/` | Generated DB/auth clients (do not edit by hand) |
| `supabase/migrations/` | SQL migrations (`copilot_messages`, RLS + grants) |
| `src/styles.css` | OKLCH design tokens, light/dark clinical palettes, telemetry channel colors |

Equivalent monorepo layout, if you split it out:

```
apps/web        → src/routes, src/components         (UI + SSR)
apps/server     → src/routes/api, src/lib/*.server.ts (API, streaming, sockets)
packages/ui     → src/components/ui                   (design system)
packages/types  → src/lib/monitoring.ts types         (shared contracts)
packages/database → supabase/migrations               (schema + client)
```

## 3. Local setup

```sh
git clone <repo-url>
cd <repo>
pnpm install          # or: npm install / bun install
cp .env.example .env  # fill in the values below
pnpm dev              # http://localhost:8080
```

Environment variables:

| Key | Used by | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | browser | Database/API URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | browser | Publishable (safe) key |
| `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` | server | Server-side reads |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | Writes to `copilot_messages`; never expose |
| `LOVABLE_API_KEY` | server only | AI Gateway credential for `/api/chat` |

Database migration (Docker/self-hosted Postgres path):

```sh
docker compose up -d db      # local Postgres on :5432
pnpm db:migrate              # applies supabase/migrations/*.sql
pnpm db:seed                 # optional demo rows
```

On Lovable Cloud, migrations are applied automatically — no Docker needed.

## 4. Demo credentials matrix

The demo ships with a role switcher in the top bar (no password needed). For an
authenticated deployment, seed these accounts:

| Role | Email | Password | Capabilities |
| --- | --- | --- | --- |
| Admin | `admin@vitalis.demo` | `Admin#2026` | Everything + tenant/user management, sandbox scenarios |
| Physician | `physician@vitalis.demo` | `Physician#2026` | Acknowledge, assign, escalate, resolve alerts; AI assistant |
| Nurse | `nurse@vitalis.demo` | `Nurse#2026` | Acknowledge & escalate alerts; AI assistant |
| Viewer | `viewer@vitalis.demo` | `Viewer#2026` | Read-only dashboards and audit trail |

Rotate these before any non-demo deployment.

## 5. Feature reference

**Sensor simulator** — `simulateVitals()` random-walks HR, SpO₂, systolic/diastolic BP,
respiratory rate and temperature around per-patient baselines, scaled by an instability
factor. A `mulberry32` seeded PRNG keeps SSR and hydration identical (zero layout shift).
Ticks fire every 1000 ms.

**Scoring** — `news2Score()` implements the National Early Warning Score 2 bands per vital.
`sofaScore()` gives a 0–12 proxy across respiratory, cardiovascular, and other organ systems.
`riskAssessment()` blends NEWS2, trend slopes (falling SpO₂, rising HR, dropping BP) and age
into a 0–100 deterioration index with human-readable contributing factors.

**Alerts & triage** — `deriveAlerts()` emits alerts on threshold breach; `priorityFor()` maps
severity to P1 (Critical) … P4 (Informational). The store dedupes repeats, and every
acknowledge / assign / escalate / resolve action appends to an immutable audit trail.

**AI Clinical Assistant** — `/api/chat` injects a live clinical snapshot (all beds, current
vitals, scores, open alerts) into the system prompt, then streams Markdown back over SSE.
Transcripts persist to `copilot_messages`, which is locked to `service_role` only.

## 6. Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Dev server with HMR on :8080 |
| `pnpm build` | Production build |
| `pnpm preview` | Serve the production build locally |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | TypeScript project check |

See [DEPLOYMENT.md](./DEPLOYMENT.md) for production deployment, CI/CD, TLS and WebSocket configuration.
