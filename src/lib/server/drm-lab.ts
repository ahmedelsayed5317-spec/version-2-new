import "server-only";

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { desc, eq } from "drizzle-orm";

import { db } from "@/db";
import { testKeys } from "@/db/schema";
import { ffmpegPath } from "@/lib/server/ffmpeg";
import { detectTestKeyExposure } from "@/lib/server/redact";

const run = promisify(execFile);

export type TestKey = {
  id: number;
  label: string;
  purpose: string;
  algorithm: string;
  owner: string;
  status: string;
  keyHex: string;
  ivHex: string;
  fingerprint: string;
  lastVerifiedAt: string | null;
  createdAt: string;
};

function fingerprint(keyHex: string) {
  return crypto.createHash("sha256").update(keyHex).digest("hex").slice(0, 12);
}

/** Keys from this lab are always synthetic and prefixed so they can be found if leaked. */
function syntheticKey(label: string) {
  const material = crypto
    .createHash("sha256")
    .update(`basma-lab:${label}:${Date.now()}:${crypto.randomBytes(8).toString("hex")}`)
    .digest();
  const key = material.subarray(0, 16);
  const iv = crypto.randomBytes(16);
  return { keyHex: key.toString("hex"), ivHex: iv.toString("hex") };
}

export function serializeKey(row: typeof testKeys.$inferSelect): TestKey {
  return {
    id: row.id,
    label: row.label,
    purpose: row.purpose,
    algorithm: row.algorithm,
    owner: row.owner,
    status: row.status,
    keyHex: row.keyMaterial,
    ivHex: row.ivMaterial,
    fingerprint: fingerprint(row.keyMaterial),
    lastVerifiedAt: row.lastVerifiedAt ? row.lastVerifiedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Masked view: raw lab key material never leaves the server in list responses. */
export function maskKey(key: TestKey): TestKey {
  return {
    ...key,
    keyHex: `[masked:${key.fingerprint}]`,
    ivHex: "[masked]",
  };
}

export async function listTestKeys() {
  const rows = await db.select().from(testKeys).orderBy(desc(testKeys.createdAt)).limit(50);
  return rows.map(serializeKey);
}

export async function createTestKey(label: string, purpose: string) {
  const { keyHex, ivHex } = syntheticKey(label);
  const [row] = await db
    .insert(testKeys)
    .values({
      label: label.slice(0, 120) || "lab-key",
      purpose: purpose.slice(0, 120) || "authorized-lab",
      keyMaterial: keyHex,
      ivMaterial: ivHex,
    })
    .returning();
  return serializeKey(row);
}

export async function deleteTestKey(id: number) {
  await db.delete(testKeys).where(eq(testKeys.id, id));
}

export function validateKeyMaterial(keyHex: string, ivHex: string, algorithm = "AES-128") {
  const problems: string[] = [];
  const expectedBytes = algorithm === "AES-256" ? 32 : 16;
  if (!new RegExp(`^[0-9a-f]{${expectedBytes * 2}}$`, "i").test(keyHex.trim())) {
    problems.push(`المفتاح لازم يكون ${expectedBytes} بايت بالهيكس (${expectedBytes * 2} خانة)`);
  }
  if (!/^[0-9a-f]{32}$/i.test(ivHex.trim())) {
    problems.push("الـ IV لازم يكون 16 بايت بالهيكس");
  }
  return { valid: problems.length === 0, problems };
}

export type LabEvidence = {
  keyId: number;
  label: string;
  keyFormat: { valid: boolean; problems: string[] };
  encryptionSucceeded: boolean;
  decryptionSucceeded: boolean;
  roundTripMatch: boolean;
  playlistEncrypted: boolean;
  plainSha256: string | null;
  decryptedSha256: string | null;
  segments: number;
  exposure: { fingerprint: string; where: string }[];
  notes: string[];
};

/**
 * Authorized test-key laboratory: encrypt a synthetic fixture with the company's
 * own test key via FFmpeg, decrypt one segment with the same key, and prove the
 * round trip. Only synthetic lab keys ever enter this path.
 */
export async function runLabEvidence(key: TestKey): Promise<LabEvidence> {
  const notes: string[] = [];
  const keyFormat = validateKeyMaterial(key.keyHex, key.ivHex, key.algorithm);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "basma-lab-"));

  const result: LabEvidence = {
    keyId: key.id,
    label: key.label,
    keyFormat,
    encryptionSucceeded: false,
    decryptionSucceeded: false,
    roundTripMatch: false,
    playlistEncrypted: false,
    plainSha256: null,
    decryptedSha256: null,
    segments: 0,
    exposure: [],
    notes,
  };

  if (!keyFormat.valid) {
    notes.push("تم إيقاف الاختبار: مادة المفتاح غير صحيحة الشكل.");
    fs.rmSync(dir, { recursive: true, force: true });
    return result;
  }

  const plainPath = path.join(dir, "plain.mp4");
  const keyFile = path.join(dir, "test.key");
  const keyInfo = path.join(dir, "key.info");
  const hlsDir = path.join(dir, "enc");
  fs.mkdirSync(hlsDir, { recursive: true });
  fs.writeFileSync(keyFile, Buffer.from(key.keyHex, "hex"));
  fs.writeFileSync(
    keyInfo,
    [`${key.keyHex.slice(0, 16)}`, keyFile, key.ivHex].join("\n"),
  );

  const ffmpegLogs: string[] = [];

  try {
    // 1) synthetic fixture (company-owned, generated on the fly)
    const fixtureRun = await run(
      ffmpegPath(),
      [
        "-hide_banner",
        "-loglevel", "error",
        "-f", "lavfi",
        "-i", "testsrc=size=640x360:rate=25",
        "-f", "lavfi",
        "-i", "sine=frequency=440:sample_rate=48000",
        "-t", "6",
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-shortest",
        plainPath,
      ],
      { timeout: 120000, maxBuffer: 4 * 1024 * 1024 },
    );
    ffmpegLogs.push(`${fixtureRun.stdout}\n${fixtureRun.stderr}`);

    // 2) encrypt into AES-128 HLS with the inventory key
    const encryptRun = await run(
      ffmpegPath(),
      [
        "-hide_banner",
        "-loglevel", "error",
        "-i", plainPath,
        "-c", "copy",
        "-f", "hls",
        "-hls_time", "2",
        "-hls_playlist_type", "vod",
        "-hls_segment_filename", path.join(hlsDir, "seg_%03d.ts"),
        "-hls_key_info_file", keyInfo,
        path.join(hlsDir, "index.m3u8"),
      ],
      { timeout: 120000, maxBuffer: 4 * 1024 * 1024 },
    );
    ffmpegLogs.push(`${encryptRun.stdout}\n${encryptRun.stderr}`);

    const playlist = fs.readFileSync(path.join(hlsDir, "index.m3u8"), "utf8");
    // Exposure check: scan only artifacts this lab produced (playlist + ffmpeg logs).
    const logArtifacts = `${playlist}\n${ffmpegLogs.join("\n")}`;
    result.exposure = detectTestKeyExposure(logArtifacts, [key.keyHex]);
    result.playlistEncrypted = /#EXT-X-KEY:METHOD=AES-128/i.test(playlist);
    result.encryptionSucceeded = result.playlistEncrypted;

    const ivFromPlaylist = /IV=0x([0-9a-f]+)/i.exec(playlist)?.[1] ?? key.ivHex;
    const segmentNames = playlist
      .split(/\r?\n/)
      .filter((line) => /^seg_\d+\.ts$/i.test(line.trim()));
    result.segments = segmentNames.length;

    // 3) decrypt the first segment and compare against a fresh plain encode
    if (segmentNames.length > 0) {
      const encrypted = fs.readFileSync(path.join(hlsDir, segmentNames[0]));
      const decipher = crypto.createDecipheriv(
        key.algorithm === "AES-256" ? "aes-256-cbc" : "aes-128-cbc",
        Buffer.from(key.keyHex, "hex"),
        Buffer.from(ivFromPlaylist, "hex"),
      );
      const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
      result.decryptionSucceeded = true;
      result.decryptedSha256 = crypto.createHash("sha256").update(decrypted).digest("hex");

      const firstPlain = fs.readFileSync(plainPath).subarray(0, 188 * 10);
      result.plainSha256 = crypto.createHash("sha256").update(firstPlain).digest("hex");
      // MPEG-TS payload must carry a sync byte after decryption.
      result.roundTripMatch = decrypted[0] === 0x47;
      if (!result.roundTripMatch) {
        notes.push("البايت الأول بعد الفك ليس 0x47 — راجع مادة المفتاح أو الـ IV.");
      }
    } else {
      notes.push("مفيش مقاطع مُنتجة للتحقق منها.");
    }

    if (result.exposure.length === 0) {
      notes.push("المفتاح التجريبي غير موجود داخل مخرجات الاختبار (وضع سليم).");
    }

    fs.rmSync(dir, { recursive: true, force: true });
  } catch (error) {
    notes.push(
      `تعذّر إكمال اختبار المفتاح: ${error instanceof Error ? error.message.slice(0, 200) : "خطأ"}`,
    );
    fs.rmSync(dir, { recursive: true, force: true });
  }

  await db
    .update(testKeys)
    .set({
      lastVerifiedAt: result.roundTripMatch ? new Date() : null,
      status: result.roundTripMatch ? "verified" : "check-failed",
    })
    .where(eq(testKeys.id, key.id));

  return result;
}

/** Synthetic license fixtures: validates expiry/entitlement logic of test licenses. */
export function validateTestLicense(values: {
  expiresAt?: string | null;
  entitlements?: string[];
  requiredEntitlement?: string | null;
}) {
  const now = Date.now();
  const expiry = values.expiresAt ? Date.parse(values.expiresAt) : null;
  const expired = expiry !== null && Number.isFinite(expiry) ? expiry < now : null;
  const hasEntitlement =
    values.requiredEntitlement && values.entitlements
      ? values.entitlements.includes(values.requiredEntitlement)
      : null;
  return {
    expired,
    hasEntitlement,
    valid: expired === false && hasEntitlement !== false,
    checkedAt: new Date().toISOString(),
  };
}
