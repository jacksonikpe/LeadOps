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
