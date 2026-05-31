# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project context

This is an AI lead qualification platform — a productized SaaS for client #1. Phase 1 goal: ship a sellable, safe system within two weeks. Optimize for shipping, not for elegance. Full scope, request flow, and DB schema in `docs/architecture.md`.

## Commands

```bash
pnpm dev      # Start dev server at localhost:3000
pnpm build    # Production build
pnpm start    # Run production build
pnpm lint     # ESLint (no --fix flag; run manually with eslint --fix if needed)
```

There is no test runner configured yet.

## Stack

- **Next.js 16.2.6** with App Router — read `node_modules/next/dist/docs/` before writing any Next.js-specific code (see AGENTS.md)
- **React 19.2.4**
- **TypeScript 5** (strict mode, `moduleResolution: bundler`)
- **Tailwind CSS v4** — configured via `postcss.config.mjs`; no `tailwind.config.js`; uses `@import "tailwindcss"` and `@theme inline {}` in `globals.css` instead of the v3 config file
- **PostgreSQL (Neon)** + **Drizzle ORM** for data
- **Clerk** for auth and organizations
- **Trigger.dev** for async jobs (lead scoring)
- **Zod** for input validation
- **OpenAI** (gpt-4o-mini for scoring unless told otherwise)
- Path alias `@/*` maps to the repo root

## Architecture

Current state: `create-next-app` scaffold with App Router. Routes under `app/`. Root layout at `app/layout.tsx`, home at `app/page.tsx`.

CSS variables for colors live in `app/globals.css` under `:root` and `@theme inline`. Dark mode via `@media (prefers-color-scheme: dark)` — no `class`-based toggling. Fonts loaded via `next/font/google` in `layout.tsx` and exposed as CSS variables (`--font-geist-sans`, `--font-geist-mono`).

Feature code lives under `src/features/{leads,scoring,organizations}/` with subfolders for `components/`, `actions/`, `queries/`, `schemas/` (Zod), and `types/`. Shared UI primitives in `src/components/ui/`. Database schema and client in `src/db/`. Trigger.dev task definitions in `/trigger/`.

Full request flow, tenancy model, and database schema are in `docs/architecture.md`. Read it before touching API routes, the database, or the scoring worker.

## Non-negotiable rules

1. **Org isolation.** Every database query must be scoped by `org_id`. No exceptions. If you write a query without an org filter, you have introduced a tenancy bug. Resolve `org_id` from the Clerk session for dashboard requests, and from the ingestion token for `POST /api/lead/:token`.

2. **Ingestion endpoint returns immediately.** `POST /api/lead/:token` validates, inserts the lead with `status: "pending"`, stores the raw payload, and returns 200. It never calls OpenAI inline. Scoring happens in a Trigger.dev task.

3. **Shadow mode is enforced in the worker.** Before any routing decision or external side effect (notifications, CRM push, etc.), check `config.mode`. If `"shadow"`, score and store but do not route or notify. This check exists from day one even though Phase 1 has no notifications yet.

4. **Raw payloads are immutable.** Store the original webhook body in `leads.raw_payload` (JSONB) and never mutate it. Parsed fields go into their own columns.

5. **AI reasoning is required.** Every scored lead must have a `reasoning` string stored alongside the score. If the model returns no reasoning, treat it as a failed scoring attempt and retry.

6. **Manual overrides never overwrite AI output.** When a user overrides, set `overridden: true` and `override_value`, but keep the original `score`, `confidence`, and `reasoning` intact.

## Code conventions

- Validate every API input with Zod. No untyped request bodies.
- All DB access goes through Drizzle. No raw SQL unless there is a specific reason — document it inline.
- Server actions or API route handlers for backend logic. No business logic in client components.
- Feature-driven structure under `src/features/{leads,scoring,organizations}/`. Each feature owns its own components, actions, queries, schemas, types.
- Prompts live in `src/features/scoring/prompts/`. Do not scatter prompt strings across files.
- UI components in dashboard routes follow `docs/frontend-design.md`. Read it (including the Phase 1 calibration header) before writing any component or page.

## What not to do

- Do not add abstractions for a second client until the first client is live and paying.
- Do not introduce a monorepo, separate packages, or microservices in Phase 1.
- Do not put business logic in n8n. n8n is an adapter layer only — it receives a lead and POSTs it to our endpoint. That's it.
- Do not add features outside the Phase 1 scope without checking `docs/architecture.md` first.

## When you are unsure

Ask before inventing. If a requirement is ambiguous, stop and ask one clarifying question rather than guessing. Small scoped tasks beat large speculative ones.
