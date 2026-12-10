import "server-only";

import type { AnalysisRunRow } from "@/lib/server/analysis-brief-types";
import type { StreamAnalysis } from "@/lib/types";

/** Compact, serializable view of an assessment run for the Studio job card. */
export function buildStreamAnalysis(run: AnalysisRunRow): StreamAnalysis {
  const data = (run.data ?? {}) as Record<string, unknown>;
  const fingerprint = (data.fingerprint ?? null) as
    | {
        protocol?: string;
        category?: string;
        transport?: string;
        codecs?: string[];
        encryption?: string[];
        drm?: string[];
        confidence?: number;
      }
    | null;
  const modules = (data.modules ?? []) as {
    id: string;
    name: string;
    status: string;
    detail: string;
    durationMs: number;
  }[];
  const checks = (data.checks ?? []) as { name: string; status: string; detail: string }[];
  const streams = (data.streams ??
    (data.evidence as { streams?: unknown[] } | undefined)?.streams ??
    []) as StreamAnalysis["streams"];
  const remediation = (data.remediation ?? []) as {
    title: string;
    severity: string;
    remediation: string;
  }[];
  const evidence = (data.evidence ?? {}) as {
    security?: { grade?: string; score?: number };
    drm?: {
      systems?: string[];
      keyIds?: unknown[];
      licenseChecks?: { url: string; reachable: boolean; status: number | null }[];
    };
    media?: {
      format?: string | null;
      durationSec?: number | null;
      streams?: { type: string; codec: string; width: number | null; height: number | null }[];
    };
    recon?: { inventory?: Record<string, string[]> };
    sources?: { files?: unknown[]; findings?: unknown[] };
  };

  const inventory: Record<string, number> = {};
  for (const [key, value] of Object.entries(evidence.recon?.inventory ?? {})) {
    inventory[key] = Array.isArray(value) ? value.length : 0;
  }

  return {
    runId: run.id,
    status: run.status,
    engine: run.engine,
    finishedAt: run.finishedAt ? run.finishedAt.toISOString() : null,
    summary: run.summary ?? [],
    findings: (run.findings ?? []).map((finding) => ({
      id: finding.id,
      title: finding.title,
      severity: finding.severity,
      category: finding.category,
      detail: finding.detail,
      evidence: finding.evidence,
      remediation: finding.remediation,
      confidence: finding.confidence,
    })),
    modules: modules.map((module) => ({
      id: module.id,
      name: module.name,
      status: module.status,
      detail: module.detail,
      durationMs: module.durationMs,
    })),
    checks: checks.map((check) => ({
      name: check.name,
      status: check.status,
      detail: check.detail,
    })),
    fingerprint: fingerprint
      ? {
          protocol: fingerprint.protocol ?? "—",
          category: fingerprint.category ?? "unknown",
          transport: fingerprint.transport ?? "—",
          codecs: fingerprint.codecs ?? [],
          encryption: fingerprint.encryption ?? [],
          drm: fingerprint.drm ?? [],
          confidence: fingerprint.confidence ?? 0,
        }
      : null,
    streams: streams ?? [],
    inventory,
    security: evidence.security?.grade
      ? { grade: evidence.security.grade, score: evidence.security.score ?? 0 }
      : null,
    drmInfo: evidence.drm
      ? {
          systems: evidence.drm.systems ?? [],
          keyIds: Array.isArray(evidence.drm.keyIds) ? evidence.drm.keyIds.length : 0,
          licenseChecks: evidence.drm.licenseChecks ?? [],
        }
      : null,
    media: evidence.media
      ? {
          format: evidence.media.format ?? null,
          durationSec: evidence.media.durationSec ?? null,
          streams: evidence.media.streams ?? [],
        }
      : null,
    source: evidence.sources
      ? {
          files: Array.isArray(evidence.sources.files) ? evidence.sources.files.length : 0,
          findings: Array.isArray(evidence.sources.findings) ? evidence.sources.findings.length : 0,
        }
      : null,
    remediation,
    partial: Boolean(data.partial),
    retest: (data.retest ?? null) as StreamAnalysis["retest"],
  };
}
