import crypto from "node:crypto";
import { and, desc, eq, gt, inArray, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { pdfCache } from "@/db/schema";

const HOT_BUFFER_MAX_ITEMS = 12;
const HOT_BUFFER_MAX_TOTAL_BYTES = 24 * 1024 * 1024; // 24 MB
const HOT_BUFFER_TTL_MS = 1000 * 60 * 15; // 15 minutes

const HOT_TEXT_MAX_ITEMS = 40;
const HOT_TEXT_TTL_MS = 1000 * 60 * 30; // 30 minutes

const MAX_DB_CACHE_PDF_BYTES = 3 * 1024 * 1024; // 3 MB (~4 MB base64)
const DB_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const DB_CACHE_MAX_ROWS = 120;

interface HotBufferEntry {
  buffer: Buffer;
  resolvedUrl: string;
  sourceKind: string;
  expiresAt: number;
}

interface HotTextEntry {
  text: string;
  resolvedUrl: string;
  sourceKind: string;
  expiresAt: number;
}

const hotPdfBufferCache = new Map<string, HotBufferEntry>();
const hotPdfTextCache = new Map<string, HotTextEntry>();
let hotBufferTotalBytes = 0;

export function normalizePdfUrlForHash(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  const hashIdx = trimmed.indexOf("#");
  return hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
}

export function hashPdfUrl(rawUrl: string): string {
  return crypto
    .createHash("sha256")
    .update(normalizePdfUrlForHash(rawUrl))
    .digest("hex");
}

function evictHotBufferIfNeeded(incomingBytes: number) {
  const now = Date.now();
  for (const [k, v] of hotPdfBufferCache.entries()) {
    if (v.expiresAt <= now) {
      hotBufferTotalBytes -= v.buffer.byteLength;
      hotPdfBufferCache.delete(k);
    }
  }
  while (
    hotPdfBufferCache.size > 0 &&
    (hotPdfBufferCache.size >= HOT_BUFFER_MAX_ITEMS ||
      hotBufferTotalBytes + incomingBytes > HOT_BUFFER_MAX_TOTAL_BYTES)
  ) {
    const oldestKey = hotPdfBufferCache.keys().next().value;
    if (!oldestKey) break;
    const oldest = hotPdfBufferCache.get(oldestKey);
    if (oldest) hotBufferTotalBytes -= oldest.buffer.byteLength;
    hotPdfBufferCache.delete(oldestKey);
  }
}

function setHotBuffer(
  hash: string,
  buffer: Buffer,
  resolvedUrl: string,
  sourceKind: string
) {
  if (buffer.byteLength > HOT_BUFFER_MAX_TOTAL_BYTES / 2) return;
  const existing = hotPdfBufferCache.get(hash);
  if (existing) {
    hotBufferTotalBytes -= existing.buffer.byteLength;
    hotPdfBufferCache.delete(hash);
  }
  evictHotBufferIfNeeded(buffer.byteLength);
  hotPdfBufferCache.set(hash, {
    buffer,
    resolvedUrl,
    sourceKind,
    expiresAt: Date.now() + HOT_BUFFER_TTL_MS,
  });
  hotBufferTotalBytes += buffer.byteLength;
}

function setHotText(
  hash: string,
  text: string,
  resolvedUrl: string,
  sourceKind: string
) {
  if (hotPdfTextCache.has(hash)) {
    hotPdfTextCache.delete(hash);
  }
  if (hotPdfTextCache.size >= HOT_TEXT_MAX_ITEMS) {
    const oldestKey = hotPdfTextCache.keys().next().value;
    if (oldestKey) hotPdfTextCache.delete(oldestKey);
  }
  hotPdfTextCache.set(hash, {
    text,
    resolvedUrl,
    sourceKind,
    expiresAt: Date.now() + HOT_TEXT_TTL_MS,
  });
}

export interface CachedPdfEntry {
  buffer: Buffer | null;
  extractedText: string | null;
  resolvedUrl: string;
  sourceKind: string;
  cacheLayer: "memory" | "db";
}

export async function getCachedPdfEntry(
  sourceUrl: string
): Promise<CachedPdfEntry | null> {
  const hash = hashPdfUrl(sourceUrl);
  const now = Date.now();

  const memBuf = hotPdfBufferCache.get(hash);
  const memText = hotPdfTextCache.get(hash);

  const validBuf = memBuf && memBuf.expiresAt > now ? memBuf : null;
  const validText = memText && memText.expiresAt > now ? memText : null;

  if (memBuf && !validBuf) {
    hotBufferTotalBytes -= memBuf.buffer.byteLength;
    hotPdfBufferCache.delete(hash);
  }
  if (memText && !validText) {
    hotPdfTextCache.delete(hash);
  }

  if (validBuf) {
    return {
      buffer: validBuf.buffer,
      extractedText: validText?.text ?? null,
      resolvedUrl: validBuf.resolvedUrl,
      sourceKind: validBuf.sourceKind,
      cacheLayer: "memory",
    };
  }

  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(pdfCache)
      .where(and(eq(pdfCache.urlHash, hash), gt(pdfCache.expiresAt, new Date())))
      .limit(1);

    const row = rows[0];
    if (!row) {
      if (validText) {
        return {
          buffer: null,
          extractedText: validText.text,
          resolvedUrl: validText.resolvedUrl,
          sourceKind: validText.sourceKind,
          cacheLayer: "memory",
        };
      }
      return null;
    }

    const buffer = row.pdfBase64 ? Buffer.from(row.pdfBase64, "base64") : null;
    const extractedText = row.extractedText ?? validText?.text ?? null;

    if (buffer) {
      setHotBuffer(hash, buffer, row.resolvedUrl, row.sourceKind);
    }
    if (extractedText) {
      setHotText(hash, extractedText, row.resolvedUrl, row.sourceKind);
    }

    return {
      buffer,
      extractedText,
      resolvedUrl: row.resolvedUrl,
      sourceKind: row.sourceKind,
      cacheLayer: "db",
    };
  } catch (err) {
    console.warn("[SmartSari] pdf_cache read error:", err);
    if (validText) {
      return {
        buffer: null,
        extractedText: validText.text,
        resolvedUrl: validText.resolvedUrl,
        sourceKind: validText.sourceKind,
        cacheLayer: "memory",
      };
    }
    return null;
  }
}

async function pruneDbPdfCacheIfNeeded() {
  if (Math.random() >= 0.15) return;
  try {
    const db = getDb();
    await db.delete(pdfCache).where(lt(pdfCache.expiresAt, new Date()));

    const overflow = await db
      .select({ urlHash: pdfCache.urlHash })
      .from(pdfCache)
      .orderBy(desc(pdfCache.createdAt))
      .offset(DB_CACHE_MAX_ROWS);

    if (overflow.length > 0) {
      await db
        .delete(pdfCache)
        .where(
          inArray(
            pdfCache.urlHash,
            overflow.map((r) => r.urlHash)
          )
        );
    }
  } catch (err) {
    console.warn("[SmartSari] pdf_cache prune error:", err);
  }
}

export async function saveCachedPdfBuffer(params: {
  sourceUrl: string;
  resolvedUrl: string;
  sourceKind: string;
  buffer: Buffer;
  extractedText?: string | null;
}): Promise<void> {
  const hash = hashPdfUrl(params.sourceUrl);
  setHotBuffer(hash, params.buffer, params.resolvedUrl, params.sourceKind);
  if (params.extractedText) {
    setHotText(
      hash,
      params.extractedText,
      params.resolvedUrl,
      params.sourceKind
    );
  }

  try {
    const db = getDb();
    const expiresAt = new Date(Date.now() + DB_CACHE_TTL_MS);
    const pdfBase64 =
      params.buffer.byteLength <= MAX_DB_CACHE_PDF_BYTES
        ? params.buffer.toString("base64")
        : null;

    await db
      .insert(pdfCache)
      .values({
        urlHash: hash,
        sourceUrl: params.sourceUrl,
        resolvedUrl: params.resolvedUrl,
        sourceKind: params.sourceKind,
        byteSize: params.buffer.byteLength,
        pdfBase64,
        extractedText: params.extractedText ?? null,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: pdfCache.urlHash,
        set: {
          resolvedUrl: params.resolvedUrl,
          sourceKind: params.sourceKind,
          byteSize: params.buffer.byteLength,
          pdfBase64,
          ...(params.extractedText
            ? { extractedText: params.extractedText }
            : {}),
          createdAt: new Date(),
          expiresAt,
        },
      });

    await pruneDbPdfCacheIfNeeded();
  } catch (err) {
    console.warn("[SmartSari] pdf_cache write error:", err);
  }
}

export async function saveCachedPdfText(
  sourceUrl: string,
  extractedText: string,
  resolvedUrl?: string,
  sourceKind = "direct"
): Promise<void> {
  const hash = hashPdfUrl(sourceUrl);
  const resolved = resolvedUrl || sourceUrl;
  setHotText(hash, extractedText, resolved, sourceKind);

  try {
    const db = getDb();
    const expiresAt = new Date(Date.now() + DB_CACHE_TTL_MS);

    await db
      .insert(pdfCache)
      .values({
        urlHash: hash,
        sourceUrl,
        resolvedUrl: resolved,
        sourceKind,
        byteSize: 0,
        pdfBase64: null,
        extractedText,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: pdfCache.urlHash,
        set: {
          extractedText,
          expiresAt,
        },
      });
  } catch (err) {
    console.warn("[SmartSari] pdf_cache text write error:", err);
  }
}

export async function hasCachedPdf(sourceUrl: string): Promise<boolean> {
  const hash = hashPdfUrl(sourceUrl);
  const mem = hotPdfBufferCache.get(hash);
  if (mem && mem.expiresAt > Date.now()) {
    return true;
  }

  try {
    const db = getDb();
    const rows = await db
      .select({ urlHash: pdfCache.urlHash, hasBinary: pdfCache.pdfBase64 })
      .from(pdfCache)
      .where(and(eq(pdfCache.urlHash, hash), gt(pdfCache.expiresAt, new Date())))
      .limit(1);
    return Boolean(rows[0]?.hasBinary);
  } catch {
    return false;
  }
}
