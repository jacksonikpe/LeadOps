# LeadOps

An AI lead qualification platform. Inbound leads are scored by an LLM using per-client prompts, with full reasoning attached, and routed based on score and confidence.

> **Status:** Phase 1 feature-complete. The full pipeline — ingestion → async scoring → dashboard with manual override — is built and verified end-to-end, including the cross-org tenancy test. Remaining step before launch: deploy to Vercel.

## What it does

A business receives inbound leads from web forms, WhatsApp, Meta Ads, or any other channel. n8n forwards each lead to a per-client webhook on this platform. The ingestion endpoint validates the payload, stores it with the original raw body intact, and returns 200 in milliseconds. A separate Trigger.dev worker picks up the lead, loads the client's scoring prompt, calls OpenAI's gpt-4o-mini for evaluation, and writes back a score (0–100), confidence (low/medium/high), and a human-readable reasoning string. The dashboard surfaces these scored leads to the client's team with the ability to manually override the AI's decision without overwriting the original output.

The first paying client is the Phase 1 validation goal. Everything else (multi-region scaling, marketplace dynamics, second-product abstractions) is deliberately out of scope until there is a second customer asking for it.

## Stack

- **Next.js 16** (App Router) + TypeScript strict mode
- **PostgreSQL (Neon)** + **Drizzle ORM** for data
- **Clerk** for auth and multi-tenant organizations
- **Trigger.dev** for async scoring jobs
- **OpenAI gpt-4o-mini** for lead evaluation
- **Zod** for validation at every API boundary
- **Tailwind CSS v4**
- Deployed on **Vercel**

## Documentation

This project is documentation-driven. The runbook, decisions, and rationale all live in `docs/`:

- **[docs/overview.md](docs/overview.md)** — what the product is, who it's for, and the reasoning behind every major architectural decision. Start here for context.
- **[docs/architecture.md](docs/architecture.md)** — request flow, tenancy model, database schema, and feature folder layout. The technical spec.
- **[docs/setup.md](docs/setup.md)** — phase-by-phase build runbook. How the system was built, what was committed at each milestone, and what each phase deferred to later.
- **[CLAUDE.md](CLAUDE.md)** — non-negotiable rules and code conventions (org isolation, shadow mode enforcement, async ingestion, raw payload immutability).

## What's built

- Multi-tenant data schema with strict org isolation
- Public webhook endpoint (`POST /api/lead/:token`) — validates, persists, returns in milliseconds
- Async scoring worker via Trigger.dev — calls OpenAI, writes score + reasoning back to the lead
- Shadow mode convention enforced in the scoring worker from day one
- Seed script for onboarding a client
- Clerk authentication with organization support
- Dashboard — org-scoped leads table, lead detail with prominent AI reasoning and the original raw payload, and manual override that updates status without overwriting the AI's score or reasoning
- Verified end-to-end, including the cross-org tenancy test (one org cannot read another's leads, even by guessing the URL)

## Before launch

- Deploy to Vercel

## What's intentionally deferred

Documented in `docs/architecture.md` and `docs/setup.md`: prompt versioning, score breakdowns by category, feedback UI, audit logs, email digests, ROI tracking, cost caps, webhook signature validation, and retry queues. All have a home in Phase 2–5; none are needed to ship to client #1.

## Running locally

Prerequisites: a Neon Postgres database, a Clerk application with organizations enabled, an OpenAI API key, and a Trigger.dev project. Setup details in `docs/setup.md`.

```bash
pnpm install
cp .env.example .env.local   # fill in the keys
pnpm db:generate
pnpm db:migrate
pnpm dev                     # Next.js
# in a separate terminal:
npx trigger.dev@latest dev   # async worker
```

## Project history

The git history is structured with Conventional Commits and phase tags. Anyone reading this repo can trace exactly how the system was built:

```bash
git log --oneline               # commit history with scoped subjects
git tag                         # phase milestones (phase-a-foundation, phase-b-data, ...)
```

Each tag points at a known-good shippable state for that phase.
