# Architecture — Phase 1

Scope: ship a sellable lead qualification system for one paying client. Anything beyond this lives in the roadmap, not the code.

## Request flow

```
Lead source (web form, WhatsApp, Meta Ads)
       │
       ▼
n8n / Make (adapter only — adds idempotency key, forwards)
       │
       ▼
POST /api/lead/:token         ← returns 200 immediately
       │  (writes lead with status="pending", raw_payload stored)
       ▼
Postgres (leads table)
       │
       ▼
Trigger.dev task: scoreLead
       │  - loads org config
       │  - calls OpenAI
       │  - writes score, confidence, reasoning
       │  - applies status logic (respecting shadow mode)
       ▼
Dashboard (Next.js, Clerk-authed, org-scoped queries)
```

Two hard boundaries: the API endpoint never calls OpenAI, and the scoring worker never talks to the outside world except OpenAI and the database.

## Tenancy model

One Clerk organization = one tenant. Every row in `leads`, `configs`, and `lead_sources` carries `org_id`. The ingestion endpoint resolves `org_id` from the token in the URL (`lead_sources.token` → `org_id`). Dashboard requests resolve `org_id` from the Clerk session. There is no code path where `org_id` comes from the request body.

## Database (Phase 1)

```
organizations    id, name, created_at
lead_sources     id, org_id, token (unique), source_name
configs          id, org_id, prompt, mode ("shadow"|"active"), created_at
leads            id, org_id, config_id, name, email, message,
                 score, confidence, reasoning,
                 status ("pending"|"qualified"|"rejected"|"review"),
                 overridden (bool), override_value,
                 raw_payload (jsonb), source,
                 created_at, processed_at
```

Indexes that matter on day one: `leads(org_id, created_at desc)` for the dashboard list, `leads(status)` for the worker to find pending rows, `lead_sources(token)` unique for ingestion lookup.

No prompt versioning, no audit log, no feedback table in Phase 1. They're in the roadmap.

## Status logic

After scoring:

- `confidence === "low"` → `status = "review"`
- `score > 70` → `status = "qualified"`
- otherwise → `status = "rejected"`

If `config.mode === "shadow"`, the score and reasoning are still stored, but no notification or routing side effects fire. In Phase 1 there are no side effects yet — the shadow check is still wired in so the worker is correct from the start.

## What is explicitly out of scope for Phase 1

Score breakdowns (Phase 2). Feedback ("this was wrong") UI (Phase 2). Idempotency dedup beyond what n8n provides (Phase 2). Audit logs (Phase 2). Prompt versioning and rollback (Phase 3). Email digests and ROI tracking (Phase 4). Cost caps, rate limits, webhook signatures, encryption, retry/DLQ (Phase 5).

If a task touches any of the above, push back and confirm before building it.

## Folder layout

```
src/
  app/                      Next.js routes
    api/lead/[token]/       ingestion endpoint
    (dashboard)/            authed dashboard routes
  features/
    leads/                  list, detail, override
    scoring/                Trigger.dev task, prompts, OpenAI client
    organizations/          org setup, token issuance
    playground/             admin prompt-testing UI (week 2)
  components/ui/            shared primitives
  db/                       Drizzle schema, client, migrations
  lib/                      shared utilities (auth helpers, etc.)
trigger/                    Trigger.dev task definitions
docs/
  architecture.md           this file
CLAUDE.md                   repo-level instructions for Claude Code
```

## Decisions worth remembering

- **Single Next.js app, not a monorepo.** Promote later if a second consumer of the code appears.
- **Trigger.dev for async**, not a custom worker. One less thing to operate during Phase 1.
- **n8n is an adapter, not a workflow engine.** It receives a lead from a source and POSTs to our endpoint. Any logic that lives in n8n is a bug.
- **Shadow mode from day one.** First client goes live in shadow for at least the first batch of leads. Switching to active is a config update, not a deploy.
