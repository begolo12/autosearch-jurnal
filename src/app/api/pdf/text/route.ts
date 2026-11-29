import { NextRequest, NextResponse } from "next/server";
import { isAllowedSameOriginAssetRequest } from "@/lib/auth-security";
import { getOrExtractPdfText, PdfFetchError } from "@/lib/pdf";
import { checkRateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;

export async function GET(request: NextRequest) {
  if (!isAllowedSameOriginAssetRequest(request)) {
    return NextResponse.json(
      { error: "Akses pembacaan teks PDF dari situs eksternal tidak diizinkan." },
      { status: 403 }
    );
  }

  const rl = await checkRateLimit(request, "pdf_text", 20, 60, true);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak permintaan baca teks. Coba lagi dalam ${rl.retryAfterSeconds} detik.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
    );
  }

  const url = request.nextUrl.searchParams.get("url");
  const doi = request.nextUrl.searchParams.get("doi");
  const refresh = request.nextUrl.searchParams.get("refresh") === "1";

  if (!url) {
    return NextResponse.json(
      { error: "Parameter URL PDF wajib diisi." },
      { status: 400 }
    );
  }

  if (url.length > 2000 || (doi && doi.length > 200)) {
    return NextResponse.json(
      { error: "Parameter permintaan PDF tidak valid." },
      { status: 400 }
    );
  }

  try {
    const result = await getOrExtractPdfText(url, doi, { skipCache: refresh });

    return NextResponse.json(
      {
        text: result.text,
        charCount: result.text.length,
        source: result.source,
        cached: result.cached,
      },
      {
        status: 200,
        headers: {
          "X-Content-Type-Options": "nosniff",
          "X-SmartSari-Cache": result.cached ? "HIT" : "MISS",
          "Cache-Control": "private, max-age=86400",
        },
      }
    );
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
      {
        error: "Gagal mengekstrak teks PDF dari penerbit.",
        code: "FETCH_FAILED",
        fallbackUrl: url,
      },
      { status: 502 }
    );
  }
}
