import { NextRequest, NextResponse } from "next/server";
import { isAllowedSameOriginAssetRequest } from "@/lib/auth-security";
import {
  fetchPdfWithFallbacksDetailed,
  PdfFetchError,
  sanitizeFilename,
} from "@/lib/pdf";
import { checkRateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;

export async function GET(request: NextRequest) {
  if (!isAllowedSameOriginAssetRequest(request)) {
    return NextResponse.json(
      { error: "Akses pratinjau PDF dari situs eksternal tidak diizinkan." },
      { status: 403 }
    );
  }

  const rl = await checkRateLimit(request, "pdf_view", 20, 60, true);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak permintaan PDF. Coba lagi dalam ${rl.retryAfterSeconds} detik.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
    );
  }

  const url = request.nextUrl.searchParams.get("url");
  const title = request.nextUrl.searchParams.get("title") || "jurnal-q1";
  const doi = request.nextUrl.searchParams.get("doi");
  const refresh = request.nextUrl.searchParams.get("refresh") === "1";

  if (!url) {
    return NextResponse.json(
      { error: "Parameter URL PDF wajib diisi." },
      { status: 400 }
    );
  }

  if (url.length > 2000 || title.length > 300 || (doi && doi.length > 200)) {
    return NextResponse.json(
      { error: "Parameter permintaan PDF tidak valid." },
      { status: 400 }
    );
  }

  try {
    const result = await fetchPdfWithFallbacksDetailed(url, doi, {
      skipCache: refresh,
    });
    const filename = sanitizeFilename(title, "pdf");

    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${filename}"`,
        "X-Frame-Options": "SAMEORIGIN",
        "X-Content-Type-Options": "nosniff",
        "X-SmartSari-Cache": result.cacheHit ? "HIT" : "MISS",
        "X-SmartSari-Source": result.sourceKind,
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch (err) {
    if (err instanceof PdfFetchError) {
      const status =
        err.code === "INVALID_URL"
          ? 400
          : err.code === "PUBLISHER_BLOCKED"
            ? 403
            : err.code === "TOO_LARGE"
              ? 413
              : err.code === "NOT_A_PDF"
                ? 422
                : 502;
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          fallbackUrl: err.fallbackUrl || url,
        },
        { status }
      );
    }

    return NextResponse.json(
      { error: "Gagal memuat pratinjau PDF dari penerbit.", fallbackUrl: url },
      { status: 502 }
    );
  }
}
