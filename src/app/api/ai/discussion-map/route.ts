import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAllowedAuthOrigin } from "@/lib/auth-security";
import { generateDiscussionComparison, InferHubError } from "@/lib/inferhub";
import { checkDailyAiQuota } from "@/lib/quota";
import { checkRateLimit } from "@/lib/rate-limit";
import { attachSessionCookie } from "@/lib/session";

export const maxDuration = 60;

const discussionMapSchema = z.object({
  userFinding: z.string().max(1500).optional(),
  matrix: z.object({
    synthesis: z.string().max(10000),
    researchGaps: z.string().max(10000),
    rows: z
      .array(
        z.object({
          title: z.string().max(500),
          authorsYear: z.string().max(300),
          tier: z.string().max(60),
          objective: z.string().max(3000),
          method: z.string().max(3000),
          sample: z.string().max(3000),
          findings: z.string().max(3000),
          limitations: z.string().max(3000),
        })
      )
      .min(2)
      .max(10),
  }),
});

export async function POST(request: NextRequest) {
  if (!isAllowedAuthOrigin(request)) {
    return NextResponse.json(
      { error: "Permintaan berasal dari sumber yang tidak diizinkan." },
      { status: 403 }
    );
  }

  let body: z.infer<typeof discussionMapSchema>;
  try {
    body = discussionMapSchema.parse(await request.json());
  } catch (err) {
    const msg =
      err instanceof z.ZodError
        ? err.issues[0]?.message || "Data permintaan tidak valid."
        : "Data permintaan tidak valid.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const rl = await checkRateLimit(request, "ai_discussion_map", 10, 60, true);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak permintaan. Tunggu ${rl.retryAfterSeconds} detik.`,
      },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const quota = await checkDailyAiQuota(request);
  if (!quota.allowed) {
    return NextResponse.json(
      { error: quota.error, requireLogin: quota.requireLogin },
      {
        status: quota.status,
        headers: { "Retry-After": String(quota.retryAfterSeconds) },
      }
    );
  }

  try {
    const comparison = await generateDiscussionComparison({
      matrix: body.matrix,
      userFinding: body.userFinding,
    });
    return attachSessionCookie(
      NextResponse.json({ comparison }),
      quota.session.sessionId,
      quota.session.isNew,
      quota.session.clearStaleAuth
    );
  } catch (err) {
    await quota.refund();
    if (err instanceof InferHubError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.code === "MISSING_API_KEY" ? 503 : 502 }
      );
    }
    console.error("POST /api/ai/discussion-map error:", err);
    return NextResponse.json(
      { error: "Gagal memetakan persamaan & perbedaan temuan." },
      { status: 500 }
    );
  }
}
