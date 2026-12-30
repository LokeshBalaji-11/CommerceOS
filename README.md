# CommerceOS

Multi-agent AI e-commerce control plane built by **Team Irregulars**.

CommerceOS pairs an editorial storefront (`#F6F3EE`) with a dark control plane (`#07080C`) where five specialized agents share one live store state over an event bus. Agents never call each other directly. Every mutation passes through Sentinel policy validation, an audit log, and a human approval queue supporting Approve, Reject, and Rollback.

## Core Architecture

```
Storefront UI (Next.js)
        |
        v
  REST + SSE Stream (/api/events/stream)
        |
        v
  FastAPI Backend + AgentEngine Event Bus
        |
        +---> Concierge         (discovery, fit notes, bundles)
        +---> Merchant Co-Pilot (listing copy, review triage, campaigns)
        +---> Ops & Pricing     (aged inventory, markdown proposals)
        +---> Fulfillment & CX  (returns clustering, COD RTO risk)
        +---> Sentinel          (Profit Guard, fraud guard, approval queue)
        |
        v
  SQLite / SQLAlchemy Shared State + Audit Log
```

### The Five Agents

| Agent | Focus | Shared-State Guardrail |
|---|---|---|
| **Concierge** | Product discovery, fit warnings, bundling pairs | Cannot modify prices directly |
| **Merchant Co-Pilot** | Listing copy updates, suspicious review triage, campaigns | Submits changes through Sentinel |
| **Ops & Pricing** | Demand signals, aged inventory detection, pricing proposals | All discounts checked against Profit Guard |
| **Fulfillment & CX** | Return clusters, refund routing, COD RTO risk scoring | Refunds over $250 and RTO >= 0.80 escalate |
| **Sentinel** | Margin policy, fraud checks, approval queue, rollback | Hard constraints cannot be overridden |

## Guardrail Policies

Configured in `backend/policies.yaml`:

- **Margin floor:** `12.0%` minimum gross margin on any price change (`(price - cost) / price`)
- **Max discount:** `35%` off original price
- **Auto-refund cap:** `$250.00` (higher amounts return `NEEDS_HUMAN`)
- **COD RTO threshold:** `0.80` (orders at or above trigger `BLOCK`)

## Key Features

- **Dual-world interface:** Split, Storefront-only, and Control-only workspace modes with Framer Motion transitions, GSAP boot preloader (Escape/click to skip, respects `prefers-reduced-motion`), and sticky scroll progress bar.
- **Interactive catalog & AI drawer:** Filter 18 featured synthetic SKUs by category or search, inspect gross margin vs the 12.0% floor, review fit warnings (e.g., `SKU-JKT-001` with 8 returns citing tight shoulders), and dispatch `-15%` or `-40%` markdown checks directly to Sentinel.
- **Live React Flow topology:** Click any agent node to inspect its read/write permissions, role, and hard guardrail contract.
- **Scenario orchestration:** Trigger the Dead-Stock Negotiation thread (`SKU-JKT-005` markdown countered with a blazer + tote bundle), Return-to-Catalog flow, or a direct Profit Guard block on `SKU-JKT-002` (4.5% baseline margin).
- **Profit Guard sandbox:** Adjust unit cost, original price, proposed price, refund amount, and COD RTO risk with live threshold bars and instant `APPROVE` / `BLOCK` / `NEEDS_HUMAN` verdicts logged to the audit trail.
- **Approval queue & audit log:** Approve, Reject, or Rollback proposals with real-time state updates and persisted audit records when connected to FastAPI.
- **Honest live/simulation fallback:** Probes `/api/health` on load and connects to SSE (`/api/events/stream`) when the backend is reachable. When hosted statically without the Python API, it switches automatically to a deterministic client simulation matching `backend/policies.yaml` and displays a `Simulation Mode` indicator.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Visualization & Motion | `@xyflow/react`, Framer Motion, GSAP, Lucide Icons |
| Backend | FastAPI, Uvicorn, Pydantic, SQLAlchemy, PyYAML |
| Database | SQLite (`commerceos.db` + `backend/llm_cache.db`) |
| Realtime | Server-Sent Events (SSE) |
| Testing | pytest, TypeScript (`tsc`), ESLint |

## Project Structure

```text
backend/
  main.py           FastAPI app, lifespan auto-seed, REST & SSE endpoints
  engine.py         Event bus router, SSE subscriber dispatch, SentinelGuard
  models.py         SQLAlchemy ORM schema (14 tables)
  repositories.py   Data access repositories
  llm_router.py     Multi-provider router with SQLite response cache & replay
  llm_routing.yaml  Ordered fallback config per task
  policies.yaml     Sentinel Profit Guard and fraud thresholds
  tests/            pytest suite covering seeding, engine, router, contracts
frontend/
  app/              Next.js App Router layout, globals, and control plane page
  components/       Preloader, AgentGraph, ActivityFeed, ApprovalQueue, Drawer, Sandbox
  src/contracts/    Shared TypeScript types and deterministic simulation data
seed/
  seed.py           Synthetic dataset generator (28 products, 214+ orders, 19 returns, 30 reviews)
docs/
  contracts.md      REST API, SSE, and negotiation payload contracts
```

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 20+ and npm

### 1. Configure environment

Copy the template and keep API keys empty if you want offline mock mode (default):

```bash
cp .env.example .env
```

Key variables:

| Variable | Default | Purpose |
|---|---|---|
| `LLM_MODE` | `mock` | `mock` (offline deterministic), `replay` (cache only), or `live` |
| `GEMINI_API_KEY` | empty | Optional Gemini key for live mode |
| `GROQ_API_KEY` | empty | Optional Groq key for live mode |
| `BACKEND_PORT` | `8000` | FastAPI port |
| `FRONTEND_PORT` | `3000` | Next.js port |
| `DATABASE_URL` | `sqlite:///./commerceos.db` | SQLAlchemy database URL |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Frontend API base URL |

### 2. Run both services

From the repository root:

```bash
make dev
```

Or start each service in its own terminal:

```bash
# Terminal 1: FastAPI backend (run from repo root)
pip install -r backend/requirements.txt
python -m uvicorn backend.main:app --reload --port 8000

# Terminal 2: Next.js frontend
cd frontend
npm install
npm run dev
```

On first boot, the FastAPI lifespan hook creates tables and seeds synthetic data automatically if the database is empty.

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service health check |
| `GET` | `/api/summary` | Aggregated catalog, dead stock, COD risk, and queue counts |
| `GET` | `/api/policies` | Active thresholds loaded from `backend/policies.yaml` |
| `GET` | `/products`, `/inventory`, `/orders`, `/returns`, `/reviews`, `/events` | Core synthetic store data |
| `GET` | `/api/activities` | Recent event bus agent telemetry |
| `GET` | `/api/approval-queue` | Proposals pending or resolved by Sentinel |
| `POST` | `/api/approval-queue/{proposal_id}/decide` | Body: `{"decision": "approve" \| "reject" \| "rollback"}` |
| `GET` | `/api/audit-log` | Persisted audit records |
| `GET` | `/api/events/stream` (alias: `/stream`) | Live SSE stream of agent activities |
| `POST` | `/event-bus/publish` | Route an event through `AgentEngine` |
| `POST` | `/sentinel/evaluate-price` | Validate margin floor and max discount |
| `POST` | `/sentinel/evaluate-refund` | Validate auto-refund limit |
| `POST` | `/sentinel/evaluate-fraud` | Validate COD RTO risk and suspicious reviews |
| `POST` | `/demo/reset` | Re-seed database and clear in-memory activity feed |
| `POST` | `/demo/simulate-returns?n=5` | Log simulated return wave event |
| `POST` | `/demo/age-inventory?days=7` | Increment warehouse age across all SKUs |
| `GET` | `/llm/status` | Configured provider flags and active mode |

Full payload examples live in [docs/contracts.md](docs/contracts.md).

## Verification

```bash
# Backend unit and contract tests
python -m pytest backend/tests -v

# Frontend typecheck, lint, and production build
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```

## Deployment

The frontend deploys directly to Vercel with **Root Directory** set to `frontend`. Set `NEXT_PUBLIC_API_URL` in Vercel environment variables if you host the FastAPI backend separately (for example on Render, Railway, or Fly.io). Without a hosted backend URL, the deployed frontend runs in deterministic `Simulation Mode` with all interactive UI flows intact.

## Simulated vs Live Data

All catalog items, orders, returns, reviews, and customer records are synthetic fixtures generated by `seed/seed.py`. No real payments, customer identities, or live warehouse inventory are connected. Mock mode is enabled by default; `backend/llm_router.py` supports deterministic caching and replay in SQLite.
