import { sql } from "drizzle-orm";
import { connection, NextResponse } from "next/server";
import { getDb } from "@/db";

const HEALTH_CACHE_TTL_MS = 5000;
let cachedHealth: { ok: boolean; expiresAt: number } | null = null;

// Status monitoring dibaca dari env yang sudah ada saat build (NEXT_PUBLIC_*)
// atau saat runtime (SENTRY_DSN). Hanya melaporkan terisi/tidak, tidak
// pernah mengirim nilai DSN-nya.
function monitoringStatus() {
  const serverDsn = Boolean(process.env.SENTRY_DSN);
  const clientDsn = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN);
  return {
    sentryServer: serverDsn ? "on" : "off",
    sentryClient: clientDsn ? "on" : "off",
  };
}

export async function GET() {
  await connection();
  const timestamp = new Date().toISOString();
  const now = Date.now();
  const monitoring = monitoringStatus();

  if (cachedHealth && now < cachedHealth.expiresAt) {
    return NextResponse.json(
      {
        ok: cachedHealth.ok,
        status: cachedHealth.ok ? "healthy" : "degraded",
        monitoring,
        timestamp,
      },
      {
        status: cachedHealth.ok ? 200 : 503,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    cachedHealth = { ok: true, expiresAt: now + HEALTH_CACHE_TTL_MS };
    return NextResponse.json(
      { ok: true, status: "healthy", monitoring, timestamp },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[SmartSari] Health check failed:", err);
    cachedHealth = { ok: false, expiresAt: now + HEALTH_CACHE_TTL_MS };
    return NextResponse.json(
      { ok: false, status: "degraded", monitoring, timestamp },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
