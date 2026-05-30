# Overview — AI lead qualification platform

A productized SaaS that scores inbound leads using an LLM and routes them based on configurable per-client rules. This document explains what the product is, who it's for, how it works, and the reasoning behind the major architectural decisions. It's meant to be readable end-to-end as a primer for new contributors or as an interview talking-point.

## What this is

Businesses receive inbound leads from many sources — web forms, WhatsApp, Meta Ads, etc. — and need to decide which ones are worth a sales rep's time. Doing this manually is slow and inconsistent. Doing it with rigid rule engines is brittle.

This platform sits between the lead sources and the business's sales workflow. It receives a lead, scores it with an LLM using a prompt tuned per-client, attaches reasoning so the business can audit the decision, and routes the lead based on the score and confidence.

The first paying client is the validation goal for Phase 1. Everything in the system is scoped to that — no abstractions, multi-region anything, or marketplace dynamics until there's a second customer asking for them.

## Who it's for

Small-to-midsize businesses (10–100 employees) that:

- Get more inbound leads than their sales team can manually qualify
- Have enough variation in lead quality that rigid rules don't work
- Care about explainability — they want to see _why_ a lead was scored a certain way before acting on it

The first client is the design partner. Their prompt, their lead format, their definition of "qualified" — all of it informs Phase 1 decisions. Generalization comes in Phase 3+.

## How it works (high level)

```
Lead source → n8n adapter → POST /api/lead/:token → Postgres
                                                       ↓
                                          Trigger.dev scoreLead task
                                                       ↓
                                          OpenAI gpt-4o-mini
                                                       ↓
                                          Update lead with score + reasoning
                                                       ↓
                                          Dashboard (Next.js + Clerk)
```

A lead source pushes data into n8n. n8n adds an idempotency key and POSTs to a unique webhook URL — each client has their own token. The Next.js API route validates the payload, looks up which org owns the token, inserts a `pending` lead with the raw payload preserved, and returns 200 immediately. A Trigger.dev task picks it up, loads the org's scoring prompt, calls OpenAI, writes the score, confidence, and reasoning back to the lead, and updates the status. The dashboard shows the lead with full reasoning and lets a human override the AI's decision.

## Key architectural decisions

### Multi-tenancy from day one

Every row in every business table carries an `org_id`. Every query is scoped by `org_id`. The org ID is resolved from one of two sources only: the Clerk session (for dashboard requests) or the ingestion token (for the public webhook endpoint). It is never read from the request body.

The justification is that retrofitting tenancy is much harder than building with it. Even with one client, the cost of writing `where org_id = ?` from the start is near-zero. The cost of forgetting and leaking client A's leads into client B's dashboard is reputational damage you don't recover from. Clerk's organization primitive does the heavy lifting — each client signs up, creates an org, and their team joins it.

Org IDs in Postgres are stored as text and match Clerk's IDs directly (`org_2abc...`). No mapping table. This couples us to Clerk, which is a deliberate Phase 1 tradeoff — simpler now, replaceable later if Clerk becomes a problem.

### Synchronous validation, asynchronous scoring

The ingestion endpoint never calls OpenAI. It validates the payload, writes a `pending` lead, kicks off a Trigger.dev task, and returns 200 within milliseconds. Scoring happens in a separate worker.

The reason is that OpenAI calls take 2–10 seconds and occasionally fail. If the webhook holds open for that long, n8n times out and retries — and now you have duplicate leads. The async pattern means the webhook is fast, idempotent, and resilient to OpenAI outages. Trigger.dev handles retries with backoff. If OpenAI is down for an hour, leads queue up and get processed when it recovers — nothing is lost.

Trigger.dev was chosen over a custom worker because Phase 1 priority is shipping. A custom queue means provisioning Redis, writing a worker process, deploying it separately, monitoring it. Trigger.dev is a managed service with a Next.js SDK, retries, dead-letter handling, and a dashboard. One less thing to operate. The migration cost if we outgrow it is a few days, not a rewrite.

### Shadow mode from the first lead

Each org's `configs` table has a `mode` column: `"shadow"` or `"active"`. The scoring worker always writes the score, but only routes/notifies when mode is `"active"`. Phase 1 has no notifications, so the shadow check has no behavioral effect yet — but the convention is enforced in the code from day one.

This exists because the first time a client sees the AI confidently reject a lead they would have qualified, the trust is gone. Shadow mode lets a client run the system in parallel with their existing process for a week, compare results, tune the prompt against real cases, and only switch to active when they're confident. Skipping this is the kind of decision that loses customer #1.

### Raw payload preservation

Every lead stores the original webhook body in `raw_payload` (JSONB) untouched. Parsed fields go into their own columns. If we ever discover we want to extract a field we didn't originally parse — phone number, UTM source, custom form fields — it's a one-line schema change, not a re-collection effort.

This is a small thing that pays off the first time a client says "can you also use the company name field?" three months in. Yes, because the company name was always in the payload.

### Single Next.js app, no monorepo

The whole system — API, async tasks (via Trigger.dev), dashboard — is one Next.js app. No `/apps` and `/packages` split. No separate worker repo.

Solo founder, one product, one deployable. A monorepo adds Turborepo overhead, cross-package imports, build pipelines, and friction every time you add a file. It's the right call when there's a real reason — a second app sharing code, a mobile client, a CLI — and the wrong call as preemptive architecture. Promote to monorepo when there's a second consumer of the code.

### Feature-driven folders, not technical layers

Code is grouped by feature (`src/features/leads/`, `src/features/scoring/`, etc.), not by technical role (no `controllers/`, `services/`, `repositories/` at the top level). Inside each feature, there's an internal split — `components/`, `actions/`, `queries/`, `schemas/` — but a developer working on leads opens one folder, not five.

The justification is that features change together. Adding a "manual override" button touches a component, a server action, and a query — all of which live next to each other. Layer-based organization scatters those across the codebase and makes feature changes feel disproportionately large. Feature-driven keeps blast radius small.

### n8n as adapter, not workflow engine

n8n receives leads from external sources, adds an idempotency key, and POSTs to our webhook. That's its entire job. No business logic, no scoring, no routing decisions. If n8n disappeared tomorrow, replacing it with a direct integration would be a day of work because nothing important lives in it.

The temptation with no-code tools is to put logic in them because it's faster than writing code. The cost shows up later — n8n workflows can't be code-reviewed, tested, or version-controlled the way code can. They become hidden state. Treating n8n as a dumb pipe keeps the system inspectable and the codebase complete.

## Tech stack rationale

| Choice                   | Why                                                                                                                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Next.js (App Router)** | One framework for API routes, dashboard, and server actions. Vercel deployment is trivial. App Router enables server components, which simplify org-scoped data fetching.             |
| **TypeScript strict**    | Tenancy bugs and AI response parsing are exactly where types catch real bugs. Cost of strict mode is near-zero in a greenfield project.                                               |
| **PostgreSQL (Neon)**    | Mature, supports JSONB for raw payloads, well-understood. Neon's serverless driver works with Vercel's edge runtime if needed; branching is useful for testing.                       |
| **Drizzle ORM**          | Type-safe queries without a runtime layer or codegen. Migrations are SQL files you can read. Lighter and faster than Prisma.                                                          |
| **Clerk**                | Auth + organizations + invitations + user management — all out of the box. Building this in-house is weeks of work for no differentiation.                                            |
| **Trigger.dev**          | Async tasks with retries, observability, and a Next.js SDK. No infra to manage in Phase 1.                                                                                            |
| **Zod**                  | Validation at every boundary — webhook payloads, OpenAI responses, server action inputs. Errors are caught at the edge with clear messages.                                           |
| **OpenAI gpt-4o-mini**   | Cheap (~$0.15 per million input tokens), fast (~1-2s response), and good enough at structured classification for Phase 1. Upgrade to a better model later if quality is insufficient. |
| **Tailwind CSS v4**      | Default in the create-next-app scaffold; consistent with the rest of the modern Next.js ecosystem.                                                                                    |

## What Phase 1 ships

- Ingestion webhook (`POST /api/lead/:token`) that validates, stores, and queues
- Async scoring worker (Trigger.dev) that calls OpenAI and stores results
- Multi-tenant dashboard (Clerk) with org isolation enforced at the query level
- Lead detail view with AI reasoning, raw payload, and manual override
- Shadow mode convention enforced in the worker
- Seed script for onboarding a client

## What Phase 1 explicitly does not ship

- Admin playground for live prompt tuning
- Score breakdowns by category
- Feedback ("this was wrong") UI
- Idempotency dedup beyond n8n's request IDs
- Audit logs
- Prompt versioning, rollback, A/B testing
- Email digests, ROI tracking, monthly optimization
- Cost caps, rate limits, webhook signature validation, data retention

These are valuable. They're in Phases 2–5. Building them now is the trap.

## Common questions

**Why not use embeddings + a classifier instead of an LLM?**
A trained classifier would be cheaper per call and faster, but it requires labeled training data we don't have for a brand-new product. For a client with 50 leads a day, the LLM cost (~$0.50/day) is negligible against the time saved. Classifier comes after we have ~10,000 labeled examples.

**Why store reasoning if it's just a justification?**
Two reasons. First, it lets a human auditor agree or disagree with the model — the score alone is opaque. Second, it surfaces prompt failures: when reasoning consistently misses the point, the prompt needs fixing, and we wouldn't notice from scores alone.

**Why not let the LLM do routing too — just have it return "send to sales" or "ignore"?**
The model decides _score and confidence_; the system decides _status_. The decoupling matters because the score threshold for "qualified" depends on the client (one client wants the top 20% of leads, another wants the top 60%). Putting the threshold in code rather than the prompt makes it tunable without re-prompting.

**Why Clerk instead of NextAuth or Auth.js?**
NextAuth would have been free, but it doesn't ship organizations, invitations, or org-switching out of the box. Building that costs at least a week. Clerk's free tier covers Phase 1 entirely, and the time saved goes into shipping.

**What's the failure mode if OpenAI is down?**
Leads insert as `pending` and stay there. Trigger.dev retries with exponential backoff for hours. The dashboard shows them as "Processing." Nothing is lost. When OpenAI recovers, the queue drains. The endpoint and the database remain fully operational throughout.

**How do you prevent one client from seeing another's data?**
Every query is filtered by `org_id`, and `org_id` is never read from the request body — it comes from the Clerk session for dashboard requests or the public token for ingestion. The same check is applied on the lead detail page: even with a guessed URL, the query won't return another org's lead. Phase 1 includes an explicit tenancy test as part of the verification checklist.
