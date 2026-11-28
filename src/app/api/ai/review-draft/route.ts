import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAllowedAuthOrigin } from "@/lib/auth-security";
import { buildLiteratureReviewDocxBuffer } from "@/lib/docx-builder";
import { generateLiteratureReviewDraft, InferHubError } from "@/lib/inferhub";
import { checkDailyAiQuota } from "@/lib/quota";
import { checkRateLimit } from "@/lib/rate-limit";
import { attachSessionCookie } from "@/lib/session";

export const maxDuration = 60;

const reviewDraftRequestSchema = z.object({
  exportDocx: z.boolean().optional(),
  topic: z.string().max(200).optional(),
  citationStyle: z.enum(["apa", "ieee"]).default("apa"),
  matrix: z
    .object({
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
        .max(10),
    })
    .optional(),
  draft: z
    .object({
      title: z.string().min(1).max(300),
      citationStyle: z.enum(["apa", "ieee"]),
      markdownContent: z.string().min(1).max(40000),
      references: z.array(z.string().max(1000)).max(30),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  if (!isAllowedAuthOrigin(request)) {
    return NextResponse.json(
      { error: "Permintaan berasal dari sumber yang tidak diizinkan." },
      { status: 403 }
    );
  }

  let body: z.infer<typeof reviewDraftRequestSchema>;
  try {
    body = reviewDraftRequestSchema.parse(await request.json());
  } catch (err) {
    const msg =
      err instanceof z.ZodError
        ? err.issues[0]?.message || "Data permintaan tidak valid."
        : "Data permintaan tidak valid.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  if (body.exportDocx && body.draft) {
    const exportRl = await checkRateLimit(
      request,
      "ai_review_draft_export",
      20,
      60,
      true
    );
    if (!exportRl.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak permintaan ekspor. Tunggu ${exportRl.retryAfterSeconds} detik.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(exportRl.retryAfterSeconds) },
        }
      );
    }

    try {
      const buffer = await buildLiteratureReviewDocxBuffer(body.draft);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition":
            'attachment; filename="draft-tinjauan-pustaka-smartsari.docx"',
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch (err) {
      console.error("POST /api/ai/review-draft export error:", err);
      return NextResponse.json(
        { error: "Gagal mengekspor draft Bab 2 ke Word." },
        { status: 500 }
      );
    }
  }

  if (!body.matrix || body.matrix.rows.length < 2) {
    return NextResponse.json(
      { error: "Minimal 2 jurnal diperlukan untuk menyusun Draft Bab 2." },
      { status: 400 }
    );
  }

  const rl = await checkRateLimit(request, "ai_review_draft", 10, 60, true);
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
    const draft = await generateLiteratureReviewDraft({
      matrix: body.matrix,
      topic: body.topic,
      citationStyle: body.citationStyle,
    });
    return attachSessionCookie(
      NextResponse.json({ draft }),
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
    console.error("POST /api/ai/review-draft error:", err);
    return NextResponse.json(
      { error: "Gagal menyusun Draft Bab 2." },
      { status: 500 }
    );
  }
}
