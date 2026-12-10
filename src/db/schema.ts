import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

export type SourceVariant = {
  url: string;
  bandwidth: number | null;
  resolution: string | null;
};

export type SourceMeta = {
  kind: "hls" | "page" | "file" | "rtmp" | "ytdlp";
  resolvedUrl: string | null;
  variants: SourceVariant[];
  discovered: string[];
  note: string;
};

export type PipelineLog = {
  at: string;
  text: string;
};

export const streams = pgTable("streams", {
  id: serial("id").primaryKey(),
  token: varchar("token", { length: 40 }).notNull().unique(),
  sourceUrl: text("source_url").notNull(),
  sourceHost: varchar("source_host", { length: 160 }).notNull(),
  label: varchar("label", { length: 160 }).notNull(),
  status: varchar("status", { length: 24 }).notNull().default("queued"),
  stage: integer("stage").notNull().default(0),
  progress: integer("progress").notNull().default(0),
  message: text("message"),
  error: text("error"),
  frameFingerprint: text("frame_fingerprint"),
  technicalFingerprint: text("technical_fingerprint"),
  cryptoFingerprint: text("crypto_fingerprint"),
  encryptionKeyId: text("encryption_key_id"),
  variants: integer("variants").notNull().default(0),
  targetHeight: integer("target_height").notNull().default(720),
  targetFps: integer("target_fps").notNull().default(30),
  isLive: boolean("is_live").notNull().default(false),
  durationSec: integer("duration_sec"),
  videoProfile: text("video_profile"),
  accessSecret: text("access_secret"),
  analysisRunId: integer("analysis_run_id"),
  sourceMeta: jsonb("source_meta").$type<SourceMeta | null>(),
  logs: jsonb("logs").$type<PipelineLog[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  readyAt: timestamp("ready_at", { withTimezone: true }),
});

export type AnalysisFinding = {
  id: string;
  title: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  category: string;
  detail: string;
  evidence?: string;
  remediation?: string;
  confidence?: "confirmed" | "potential" | "inconclusive";
};

export type AnalysisSummary = {
  label: string;
  value: string | number;
};

export const analysisRuns = pgTable("analysis_runs", {
  id: serial("id").primaryKey(),
  kind: varchar("kind", { length: 24 }).notNull(),
  url: text("url").notNull(),
  host: varchar("host", { length: 200 }).notNull(),
  engine: varchar("engine", { length: 60 }).notNull().default("builtin"),
  status: varchar("status", { length: 24 }).notNull().default("running"),
  authorized: boolean("authorized").notNull().default(false),
  error: text("error"),
  summary: jsonb("summary").$type<AnalysisSummary[]>().notNull().default([]),
  findings: jsonb("findings").$type<AnalysisFinding[]>().notNull().default([]),
  data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
});

export const testKeys = pgTable("test_keys", {
  id: serial("id").primaryKey(),
  label: varchar("label", { length: 120 }).notNull(),
  purpose: varchar("purpose", { length: 120 }).notNull().default("authorized-lab"),
  algorithm: varchar("algorithm", { length: 32 }).notNull().default("AES-128"),
  keyMaterial: text("key_material").notNull(),
  ivMaterial: text("iv_material").notNull(),
  owner: varchar("owner", { length: 120 }).notNull().default("company-owned"),
  status: varchar("status", { length: 24 }).notNull().default("active"),
  lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const remediationTasks = pgTable("remediation_tasks", {
  id: serial("id").primaryKey(),
  runId: integer("run_id"),
  title: varchar("title", { length: 240 }).notNull(),
  severity: varchar("severity", { length: 16 }).notNull().default("medium"),
  component: varchar("component", { length: 120 }).notNull().default("platform"),
  rootCause: text("root_cause"),
  remediation: text("remediation"),
  status: varchar("status", { length: 24 }).notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  action: varchar("action", { length: 60 }).notNull(),
  target: text("target"),
  actor: varchar("actor", { length: 64 }).notNull().default("operator"),
  outcome: varchar("outcome", { length: 24 }).notNull().default("ok"),
  detail: text("detail"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const chatMessages = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  sessionId: varchar("session_id", { length: 64 }).notNull(),
  role: varchar("role", { length: 16 }).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type StreamRow = typeof streams.$inferSelect;
export type ChatMessageRow = typeof chatMessages.$inferSelect;
