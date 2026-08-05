# Deployment Guide — Vitalis ICU

Covers managed (one-click) deployment and self-hosted production infrastructure.

---

## 1. Managed deployment (fastest)

The project runs on Lovable Cloud out of the box.

1. Click **Publish** in the editor → the app deploys to `https://<slug>.lovable.app`.
2. Backend changes (migrations, server routes) deploy immediately; frontend changes go
   live when you press **Update** in the publish dialog.
3. Add a custom domain in **Project Settings → Domains** (available after first publish).

Secrets (`LOVABLE_API_KEY`, service role key) are injected by the platform — nothing to
configure manually.

---

## 2. Database

### Option A — Managed Postgres (Neon / Supabase / RDS)

```sh
# Neon
neonctl projects create --name vitalis-icu
export DATABASE_URL="postgres://user:pass@ep-xxx.neon.tech/vitalis?sslmode=require"

# Apply schema
psql "$DATABASE_URL" -f supabase/migrations/*.sql
```

Recommended settings:
- Connection pooling **on** (PgBouncer / Neon pooler) — serverless runtimes open many short-lived connections.
- `sslmode=require`.
- Point-in-time recovery enabled; daily automated backups retained 30 days.
- Separate `staging` and `production` databases, never shared.

### Option B — Redis for presence & rate limiting (Upstash)

```sh
UPSTASH_REDIS_REST_URL=https://xxx.upstash.io
UPSTASH_REDIS_REST_TOKEN=********
```

Used for WebSocket presence keys (`presence:{hospitalId}`), alert-fanout pub/sub, and
per-IP rate limits on `/api/chat`.

---

## 3. Docker production setup

`docker-compose.prod.yml`:

```yaml
services:
  web:
    build:
      context: .
      dockerfile: Dockerfile
      target: runner
    restart: always
    environment:
      NODE_ENV: production
      DATABASE_URL: ${DATABASE_URL}
      LOVABLE_API_KEY: ${LOVABLE_API_KEY}
      SUPABASE_URL: ${SUPABASE_URL}
      SUPABASE_SERVICE_ROLE_KEY: ${SUPABASE_SERVICE_ROLE_KEY}
    ports: ["3000:3000"]
    depends_on: [db, redis]
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:3000/api/public/health"]
      interval: 30s
      timeout: 5s
      retries: 3

  db:
    image: postgres:16-alpine
    restart: always
    environment:
      POSTGRES_DB: vitalis
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes: ["pgdata:/var/lib/postgresql/data"]

  redis:
    image: redis:7-alpine
    restart: always
    command: ["redis-server", "--appendonly", "yes"]
    volumes: ["redisdata:/data"]

  proxy:
    image: caddy:2-alpine
    restart: always
    ports: ["80:80", "443:443"]
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile
      - caddydata:/data
    depends_on: [web]

volumes: { pgdata: {}, redisdata: {}, caddydata: {} }
```

`Dockerfile` (multi-stage):

```dockerfile
FROM node:22-alpine AS deps
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM node:22-alpine AS builder
WORKDIR /app
RUN corepack enable
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.output ./.output
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
```

Run:

```sh
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml logs -f web
```

---

## 4. CI/CD — GitHub Actions

`.github/workflows/deploy.yml`:

```yaml
name: CI/CD
on:
  push: { branches: [main] }
  pull_request:

jobs:
  quality:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 9 }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint
      - run: pnpm typecheck
      - run: pnpm test --run
      - run: pnpm build

  migrate:
    needs: quality
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: psql "$DATABASE_URL" -f supabase/migrations/*.sql
        env: { DATABASE_URL: "${{ secrets.DATABASE_URL }}" }

  deploy:
    needs: migrate
    runs-on: ubuntu-latest
    environment: production
    steps:
      - uses: actions/checkout@v4
      - name: Build & push image
        run: |
          echo "${{ secrets.GHCR_TOKEN }}" | docker login ghcr.io -u ${{ github.actor }} --password-stdin
          docker build -t ghcr.io/${{ github.repository }}:${{ github.sha }} .
          docker push ghcr.io/${{ github.repository }}:${{ github.sha }}
      - name: Roll out
        run: |
          ssh deploy@$HOST "cd /srv/vitalis && \
            IMAGE_TAG=${{ github.sha }} docker compose -f docker-compose.prod.yml up -d"
```

Pipeline stages: **lint → typecheck → test → build → migrate → image push → zero-downtime rollout**.
Migrations run before rollout and must be backward compatible (expand/contract pattern) so
the previous revision keeps working during the swap.

Required repository secrets: `DATABASE_URL`, `LOVABLE_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
`GHCR_TOKEN`, `SSH_PRIVATE_KEY`, `HOST`.

---

## 5. Domain, TLS and Cloudflare WebSockets

**DNS**

| Record | Name | Value | Proxy |
| --- | --- | --- | --- |
| A | `@` | origin IP | Proxied (orange) |
| CNAME | `www` | `example.com` | Proxied |
| CNAME | `ws` | `example.com` | Proxied |

**TLS** — Cloudflare SSL/TLS mode **Full (strict)**. Origin certificate issued by Cloudflare
(15-year) or Let's Encrypt via Caddy:

```
example.com {
  encode gzip zstd
  reverse_proxy web:3000
}
```

Enable **Always Use HTTPS**, **HSTS** (`max-age=31536000; includeSubDomains; preload`),
minimum TLS 1.2, and Automatic HTTPS Rewrites.

**WebSockets through Cloudflare**
- Network → **WebSockets: On** (default on all plans).
- Idle timeout is ~100 s: send a ping/pong heartbeat every 30 s from both client and server.
- Do **not** enable Rocket Loader or Auto Minify on the WS route.
- Add a Configuration Rule to bypass cache for `/socket.io/*` and `/api/*`.
- Client should exponentially back off (1 s → 30 s cap) and surface the "Reconnecting" state
  already rendered in the top status bar.

---

## 6. Post-deploy checklist

- [ ] `/api/public/health` returns 200 from outside the VPC
- [ ] SSL Labs grade A or better
- [ ] WebSocket upgrade succeeds through the proxy (`wscat -c wss://ws.example.com`)
- [ ] Migrations applied; `copilot_messages` restricted to `service_role`
- [ ] Secrets present in the runtime environment; none committed to git
- [ ] Backups and PITR verified by a test restore
- [ ] Error tracking + uptime monitor pointed at production
- [ ] Demo credentials rotated or disabled
