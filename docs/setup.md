# Setup runbook — Phase 1

This is the step-by-step build for shipping the lead qualification platform to client #1.

Read `CLAUDE.md`, `AGENTS.md`, and `docs/architecture.md` before starting. All rules and conventions there are binding.

## How to use this file

- Work **one phase at a time**. After each phase, stop and verify before moving on.
- Steps marked **🛑 YOU** require human action — sign up for a service, paste a token, click a button. Stop and wait for user confirmation before continuing.
- Steps without that marker are for Claude Code to execute.
- For any Next.js 16 specific code (route handlers, middleware, layouts, server actions), read `node_modules/next/dist/docs/` first per AGENTS.md.
- Don't invent fields, files, or features not in this document or `docs/architecture.md`. If something seems missing, ask.

## Commit discipline

Every phase ends with a git commit. Every sub-step within a phase that produces a working state also commits. This is non-negotiable — it's how you roll back when something goes wrong and how you build a clean git history that recruiters can read.

Conventions:

- **Conventional Commits format**: `<type>(<scope>): <subject>`
- Types used in this project: `chore`, `feat`, `fix`, `refactor`, `docs`, `test`
- Scopes used in this project: `setup`, `db`, `auth`, `leads`, `scoring`, `dashboard`, `infra`
- Subject in imperative mood, lowercase, no trailing period
- Body (optional) explains _why_ if not obvious from the subject

Examples:

```
chore(setup): install core dependencies
feat(db): add phase 1 schema with org isolation
feat(leads): add ingestion endpoint with zod validation
feat(scoring): add trigger.dev scoreLead task with shadow mode check
```

Commit cadence per phase:

- **Phase A**: one commit per sub-step (deps, scaffold, env template) → three commits.
- **Phase B**: one commit after B.1–B.3 (drizzle setup + schema), one after B.4 (migration applied).
- **Phase C**: one commit for ClerkProvider + middleware together.
- **Phase D**: one commit for schemas + resolver + route together, one for the seed script.
- **Phase E**: one commit for OpenAI client + prompt, one for the Trigger.dev task, one for wiring the trigger into the ingestion route.
- **Phase F**: one commit per page or feature group (layout, list, detail, override action + buttons).

Before any commit, run `pnpm lint` and fix anything it flags. Do not commit code that fails lint.

Never commit `.env.local`. Never commit anything containing a real API key — if you accidentally do, stop and tell the user immediately so they can rotate the key.

When a phase is complete and verified, tag it: `git tag phase-a-foundation`, `git tag phase-b-data`, etc. This makes rollback to a known-good state trivial.

---

## Phase A — Foundation

### A.0 Commit the context docs

Before installing anything, commit the four context files so the starting point is clean.

```bash
git add CLAUDE.md AGENTS.md docs/architecture.md docs/overview.md docs/setup.md
git commit -m "docs: add project context and phase 1 runbook"
```

If `git` reports no changes, the files are already committed — continue.

### A.1 Install dependencies

```bash
pnpm add drizzle-orm @neondatabase/serverless @clerk/nextjs zod openai @trigger.dev/sdk
pnpm add -D drizzle-kit dotenv tsx
```

### A.2 Folder scaffold

```bash
mkdir -p src/features/leads/{components,actions,queries,schemas,types}
mkdir -p src/features/scoring/{prompts,actions}
mkdir -p src/features/organizations/{components,actions,queries}
mkdir -p src/db
mkdir -p src/lib
mkdir -p trigger
mkdir -p scripts
```

### A.3 Environment template

Create `.env.example` at the repo root:

```env
# Database
DATABASE_URL=

# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=

# OpenAI
OPENAI_API_KEY=

# Trigger.dev
TRIGGER_SECRET_KEY=
```

Copy it to `.env.local` (which should already be gitignored by `create-next-app`).

### A.4 Verify and commit

Run `pnpm dev`. Default page should still load with no errors. Then commit and tag:

```bash
git add .
git commit -m "chore(setup): install dependencies and scaffold feature folders"
git tag phase-a-foundation
```

Stop and confirm before Phase B.

---

## Phase B — Data layer (Neon + Drizzle)

### 🛑 YOU: Create a Neon project

1. Go to **neon.tech** and sign up (GitHub auth is fastest).
2. Click **Create project**.
3. Name: `lead-qualifier`. Postgres version: latest. Region: closest to where you'll deploy (`us-east-1` if unsure).
4. Copy the connection string under **Connection Details** (the pooled one, ending in `?sslmode=require`).
5. Paste it into `.env.local` as `DATABASE_URL=...`.

### B.1 Drizzle config

Create `drizzle.config.ts` at the repo root:

```ts
import "dotenv/config";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./src/db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
  verbose: true,
  strict: true,
});
```

### B.2 Database client

Create `src/db/client.ts`:

```ts
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const sql = neon(process.env.DATABASE_URL!);
export const db = drizzle({ client: sql, schema });
```

### B.3 Schema

Create `src/db/schema.ts`. This is the **complete Phase 1 schema** — do not add or rename columns.

```ts
import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  integer,
  jsonb,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

// Org IDs are Clerk org IDs (e.g. "org_2abc...") — strings, not UUIDs.
export const organizations = pgTable("organizations", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const leadSources = pgTable(
  "lead_sources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    sourceName: text("source_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    byToken: index("lead_sources_token_idx").on(t.token),
  }),
);

export const configs = pgTable("configs", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: text("org_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  prompt: text("prompt").notNull(),
  mode: text("mode", { enum: ["shadow", "active"] })
    .notNull()
    .default("shadow"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: text("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    configId: uuid("config_id")
      .notNull()
      .references(() => configs.id),
    name: text("name"),
    email: text("email"),
    message: text("message"),
    score: integer("score"),
    confidence: text("confidence", { enum: ["low", "medium", "high"] }),
    reasoning: text("reasoning"),
    status: text("status", {
      enum: ["pending", "qualified", "rejected", "review"],
    })
      .notNull()
      .default("pending"),
    overridden: boolean("overridden").notNull().default(false),
    overrideValue: text("override_value"),
    rawPayload: jsonb("raw_payload").notNull(),
    source: text("source"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
  },
  (t) => ({
    byOrgCreated: index("leads_org_created_idx").on(
      t.orgId,
      sql`${t.createdAt} desc`,
    ),
    byStatus: index("leads_status_idx").on(t.status),
  }),
);
```

### B.4 Generate and apply migration

Add scripts to `package.json`:

```json
"db:generate": "drizzle-kit generate",
"db:migrate": "drizzle-kit migrate",
"db:studio": "drizzle-kit studio"
```

Then run:

```bash
pnpm db:generate
pnpm db:migrate
```

### 🛑 YOU: Verify

Open Neon's SQL editor (or run `pnpm db:studio` and open the URL it prints). Confirm four tables exist: `organizations`, `lead_sources`, `configs`, `leads`.

Then commit and tag:

```bash
git add .
git commit -m "feat(db): add phase 1 schema with org isolation"
git tag phase-b-data
```

---

## Phase C — Auth (Clerk)

### 🛑 YOU: Create Clerk application

1. Go to **clerk.com** and sign up.
2. Click **Create application**. Name: `lead-qualifier`. Sign-in methods: Email + Google.
3. From the **API Keys** page, copy both keys into `.env.local`:
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...`
   - `CLERK_SECRET_KEY=sk_test_...`
4. **Critical:** in the left sidebar, click **Organizations** → **Settings** → toggle **Enable organizations**. Multi-tenancy depends on this.

### C.1 ClerkProvider

Update `app/layout.tsx` to wrap children in `<ClerkProvider>`. Keep the existing font setup and metadata intact. Add a top bar with `<SignedIn>` showing `<UserButton />` and `<OrganizationSwitcher />`, and `<SignedOut>` showing `<SignInButton />`.

### C.2 Middleware

Create `middleware.ts` at the repo root using `clerkMiddleware` from `@clerk/nextjs/server`. Protect everything **except** the public ingestion endpoint `/api/lead/:token`. The matcher should match all routes except static assets, Next internals, and the ingestion route. Read Clerk's current docs in `node_modules/@clerk/nextjs/` if anything is ambiguous.

### 🛑 YOU: Test auth

Run `pnpm dev`. Visit `localhost:3000` → you should be redirected to sign in. Sign up, then create an organization in the org switcher. Note the org ID (starts with `org_`).

Then commit and tag:

```bash
git add .
git commit -m "feat(auth): add clerk provider and middleware with org support"
git tag phase-c-auth
```

---

## Phase D — Ingestion endpoint

### D.1 Zod schema

Create `src/features/leads/schemas/ingestion.ts`:

```ts
import { z } from "zod";

export const ingestionPayloadSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  email: z.string().email().optional(),
  message: z.string().min(1).max(5000),
  source: z.string().max(100).optional(),
});

export type IngestionPayload = z.infer<typeof ingestionPayloadSchema>;
```

### D.2 Token resolver

Create `src/features/organizations/queries/resolveToken.ts`. It takes a token, queries `lead_sources` joined with the active `configs` row for that org, and returns `{ orgId, configId, sourceName, mode } | null`. For Phase 1, "active config" = the most recently created config row for the org.

### D.3 Ingestion route

Create `app/api/lead/[token]/route.ts`. The handler:

1. Reads the raw body (`await req.json()`), keeps a reference for storage.
2. Validates with `ingestionPayloadSchema`. On fail, return 400 with the issues.
3. Resolves the token via `resolveToken`. On miss, return 404.
4. Inserts a `leads` row with `orgId`, `configId`, parsed fields, `rawPayload` (the original body), `source` (from `sourceName`), and `status: "pending"`.
5. Triggers the `scoreLead` Trigger.dev task (this lands in Phase E — for now, leave a TODO).
6. Returns 200 with `{ id: leadId, status: "pending" }`.

**Do not call OpenAI here.** The route handler must return immediately.

### D.4 Seed script

Create `scripts/seed.ts` that:

1. Reads a `CLERK_ORG_ID` from process args or env.
2. Inserts an `organizations` row with that ID (name: "Seed Org") using `onConflictDoNothing`.
3. Inserts a `configs` row with a generic qualification prompt (see Phase E for the actual prompt content) and `mode: "shadow"`.
4. Inserts a `lead_sources` row with a generated random token and `sourceName: "test"`.
5. Prints the token to stdout.

Add to `package.json`: `"seed": "tsx scripts/seed.ts"`.

### 🛑 YOU: Test ingestion

```bash
CLERK_ORG_ID=<your_org_id> pnpm seed
# Copy the printed token, then:
curl -X POST http://localhost:3000/api/lead/<token> \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Lead","email":"test@example.com","message":"I need a quote for 500 units"}'
```

Expected: 200 response with a lead ID. Check Neon — there should be a row in `leads` with `status: "pending"` and the raw payload stored.

Then commit and tag:

```bash
git add .
git commit -m "feat(leads): add ingestion endpoint with zod validation and seed script"
git tag phase-d-ingestion
```

---

## Phase E — Async scoring (Trigger.dev + OpenAI)

### 🛑 YOU: Set up Trigger.dev

1. Go to **trigger.dev** and sign up.
2. Create a new project (Next.js template).
3. Copy the dev API key from the dashboard and add to `.env.local`: `TRIGGER_SECRET_KEY=tr_dev_...`.

### E.1 Initialize Trigger.dev

```bash
npx trigger.dev@latest init
```

Accept defaults. This creates `trigger.config.ts` at the repo root.

### 🛑 YOU: OpenAI key

1. Go to **platform.openai.com** → API keys → **Create new secret key**.
2. Add to `.env.local`: `OPENAI_API_KEY=sk-...`.
3. Confirm billing is set up (free trial credits work for testing).

### E.2 OpenAI client

Create `src/features/scoring/openai.ts` that exports a configured OpenAI client and a `scoreLead` function. The function takes `{ prompt, name, email, message }` and returns `{ score, confidence, reasoning }`.

It should:

- Call `gpt-4o-mini` with response_format JSON
- Send a system message containing the org's prompt + an instruction to return strict JSON shaped as `{ score: number (0-100), confidence: "low" | "medium" | "high", reasoning: string }`
- Validate the response with Zod before returning
- Throw on validation failure (the Trigger.dev task will retry)

### E.3 Scoring prompt

Create `src/features/scoring/prompts/qualifier.ts` exporting a default Phase 1 prompt string that asks the model to evaluate a lead's fit for a generic B2B service based on budget signals, urgency, and clarity. Used for seed data only — real prompts come from `configs.prompt`.

### E.4 Score lead task

Create `trigger/scoreLead.ts` defining a Trigger.dev task. The task:

1. Receives `{ leadId: string }` as payload.
2. Loads the lead with its config (single query, joined or two queries — doesn't matter).
3. Calls `scoreLead` from `src/features/scoring/openai.ts`.
4. **Checks `config.mode`**: if `"shadow"`, stores the score/confidence/reasoning but sets `status` based on logic without firing any external side effects. If `"active"`, same DB write but in Phase 1 there are still no external side effects — the check exists to enforce the convention from day one.
5. Applies status logic:
   - `confidence === "low"` → `status = "review"`
   - else `score > 70` → `status = "qualified"`
   - else → `status = "rejected"`
6. Sets `processedAt = now()`.
7. On error, lets the task retry per Trigger.dev defaults.

### E.5 Wire trigger from ingestion route

Update `app/api/lead/[token]/route.ts` to call `scoreLead.trigger({ leadId })` after the insert. Import the task reference per Trigger.dev's current SDK pattern.

### 🛑 YOU: Test scoring end-to-end

Run both dev servers:

```bash
# terminal 1
pnpm dev

# terminal 2
npx trigger.dev@latest dev
```

POST another lead via curl. Within ~30 seconds:

- Trigger.dev dashboard shows the task running and succeeding.
- The lead in Neon has `score`, `confidence`, `reasoning`, `processedAt`, and a non-pending status.

If anything fails, check the Trigger.dev run logs — they show OpenAI request/response and any errors.

Then commit and tag:

```bash
git add .
git commit -m "feat(scoring): add trigger.dev scoreLead task with shadow mode enforcement"
git tag phase-e-scoring
```

---

## Phase F — Dashboard

### F.1 Dashboard layout

Create `app/(dashboard)/layout.tsx`. It should:

- Use `auth()` from `@clerk/nextjs/server` to require a signed-in user with an active org.
- If no active org, render a "Create or select an organization" message with `<OrganizationSwitcher />`.
- Render a simple sidebar/topnav with one link: **Leads**.

### F.2 Leads list query

Create `src/features/leads/queries/listLeads.ts`. Takes `orgId` and returns leads ordered by `createdAt desc`, limited to 100. **Every query in this file must filter by `orgId`.** No exceptions.

### F.3 Leads list page

Create `app/(dashboard)/leads/page.tsx`. It:

1. Gets `orgId` from Clerk's `auth()`.
2. Calls `listLeads(orgId)`.
3. Renders a table: Name | Email | Score | Confidence | Status | Created. Status pills colored by value. Pending = "Processing", low confidence = "Needs Review" badge. Rows link to detail page.

### F.4 Lead detail page

Create `app/(dashboard)/leads/[id]/page.tsx`. It:

1. Gets `orgId` from `auth()`.
2. Loads the lead by ID **with `orgId` in the WHERE clause**. If not found, render not-found.
3. Renders: full message, AI reasoning (prominent), score, confidence, source, override status, raw payload (collapsible JSON).
4. Renders `<OverrideButtons leadId={lead.id} currentStatus={lead.status} overridden={lead.overridden} />`.

### F.5 Override server action

Create `src/features/leads/actions/override.ts`. Server action that:

1. Gets `orgId` from `auth()`.
2. Takes `{ leadId, value: "qualified" | "rejected" }`.
3. Updates the lead: `overridden = true`, `overrideValue = value`, `status = value`. **Filters by both `id` AND `orgId`** in the WHERE clause.
4. Does NOT touch `score`, `confidence`, or `reasoning`. AI output is preserved.
5. Calls `revalidatePath` for the leads list and detail pages.

### F.6 Override buttons

Create `src/features/leads/components/OverrideButtons.tsx`. A client component with two buttons (Qualified / Rejected) that call the override action. Disable both while pending. Show current override state if `overridden` is true.

### 🛑 YOU: Verify Phase 1 complete

- [ ] Sign in, create an org. Run seed for that org's ID.
- [ ] POST a lead via curl using the token.
- [ ] Within 30 seconds, lead appears in dashboard with score and reasoning.
- [ ] Click into detail page, see full reasoning and raw payload.
- [ ] Click "Qualified" — status updates, but score and reasoning unchanged.
- [ ] Sign out, sign in as a different user with a different org. Confirm you cannot see the first org's leads even if you guess the URL `/leads/<id>`.

That last check is the tenancy test. If it fails, stop everything and fix it before deploying.

Then commit and tag the completed phase:

```bash
git add .
git commit -m "feat(dashboard): add leads list, detail view, and manual override"
git tag phase-f-dashboard
git tag phase-1-complete
```

The `phase-1-complete` tag is your "known-good shippable state." Any future work that breaks something can be diffed against this tag.

---

## Deferred to later phases

The following are intentionally **out of scope** for Phase 1 even though they may seem like obvious additions:

- Admin playground for prompt tuning (week 2 or Phase 2)
- Score breakdown by category (Phase 2)
- "This was wrong" feedback button (Phase 2)
- Idempotency dedup beyond what n8n provides (Phase 2)
- Prompt versioning and rollback (Phase 3)
- Email digests, ROI tracking (Phase 4)
- Cost caps, webhook signatures, encryption, retry queues (Phase 5)

If a task touches any of these, push back and confirm with the human before building.
