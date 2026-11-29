import { NextRequest, NextResponse } from "next/server";
import { isAllowedSameOriginAssetRequest } from "@/lib/auth-security";
import { getCachedPdfEntry, saveCachedPdfText } from "@/lib/pdf-cache";
import { checkRateLimit } from "@/lib/rate-limit";

export const maxDuration = 30;

const MAX_NOVEL_TEXT_CHARS = 60000;
const VALID_ARCHIVE_ID = /^[a-zA-Z0-9._-]{2,120}$/;
const USER_AGENT = "SmartSari/2.0 (mailto:hello@smartsari.my.id)";

function stripGutenbergBoilerplate(raw: string): string {
  let text = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const startMatch = text.match(/\*{3}\s*START OF (?:THE|THIS) PROJECT GUTENBERG[\s\S]*?\*{3}/i);
  if (startMatch && startMatch.index !== undefined) {
    text = text.slice(startMatch.index + startMatch[0].length);
  }
  const endMatch = text.match(/\*{3}\s*END OF (?:THE|THIS) PROJECT GUTENBERG/i);
  if (endMatch && endMatch.index !== undefined) {
    text = text.slice(0, endMatch.index);
  }
  return text.trim();
}

function clampText(text: string): string {
  const cleaned = text.replace(/\n{3,}/g, "\n\n").trim();
  if (cleaned.length <= MAX_NOVEL_TEXT_CHARS) return cleaned;
  return (
    cleaned.slice(0, MAX_NOVEL_TEXT_CHARS) +
    "\n\n[Catatan: Sebagian lanjutan naskah dipotong karena batas panjang tampilan.]"
  );
}

async function fetchArchiveText(id: string): Promise<{ text: string; resolvedUrl: string }> {
  const metaRes = await fetch(
    `https://archive.org/metadata/${encodeURIComponent(id)}/files`,
    {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(7000),
    }
  );
  if (!metaRes.ok) {
    throw new Error(`Archive metadata HTTP ${metaRes.status}`);
  }
  const metaJson = (await metaRes.json()) as {
    result?: Array<{ name?: string; size?: string | number }>;
  };

  const candidates = (metaJson.result ?? []).filter((f) => {
    const name = f.name || "";
    const size = Number(f.size || 0);
    return (
      /\.txt$/i.test(name) &&
      !/_meta\.txt$/i.test(name) &&
      size > 1000 &&
      size < 3_000_000
    );
  });

  if (candidates.length === 0) {
    throw new Error("Berkas teks tidak ditemukan pada arsip buku ini.");
  }

  const scoreFile = (name: string) => {
    if (/-0\.txt$/i.test(name)) return 4;
    if (/-8\.txt$/i.test(name)) return 3;
    if (!/_djvu\.txt$/i.test(name)) return 2;
    return 1;
  };
  candidates.sort((a, b) => scoreFile(b.name || "") - scoreFile(a.name || ""));
  const chosen = candidates[0].name!;
  const downloadUrl = `https://archive.org/download/${encodeURIComponent(id)}/${encodeURIComponent(chosen)}`;

  const txtRes = await fetch(downloadUrl, {
    headers: { "User-Agent": USER_AGENT },
    redirect: "follow",
    signal: AbortSignal.timeout(12000),
  });
  if (!txtRes.ok) {
    throw new Error(`Archive text HTTP ${txtRes.status}`);
  }
  const raw = await txtRes.text();
  const cleaned = clampText(stripGutenbergBoilerplate(raw));
  if (cleaned.length < 80) {
    throw new Error("Isi teks buku terlalu pendek atau kosong.");
  }
  return { text: cleaned, resolvedUrl: downloadUrl };
}

async function fetchWikisourceExtract(title: string): Promise<string> {
  const url = `https://id.wikisource.org/w/api.php?action=query&titles=${encodeURIComponent(title)}&prop=extracts&explaintext=1&redirects=1&format=json`;
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) return "";
  const data = (await res.json()) as {
    query?: { pages?: Record<string, { extract?: string }> };
  };
  const page = Object.values(data.query?.pages ?? {})[0];
  return (page?.extract || "").trim();
}

async function fetchWikisourceBook(title: string): Promise<{ text: string; resolvedUrl: string }> {
  const resolvedUrl = `https://id.wikisource.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;
  const rootExtract = await fetchWikisourceExtract(title);

  if (rootExtract.length >= 1200) {
    return { text: clampText(rootExtract), resolvedUrl };
  }

  // Root page is likely a Table of Contents; fetch first 3 sub-chapters
  const listUrl = `https://id.wikisource.org/w/api.php?action=query&list=allpages&apprefix=${encodeURIComponent(`${title}/`)}&aplimit=3&format=json`;
  const listRes = await fetch(listUrl, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(6000),
  });
  const subParts: string[] = [];
  if (rootExtract.length >= 80) {
    subParts.push(rootExtract);
  }
  if (listRes.ok) {
    const listData = (await listRes.json()) as {
      query?: { allpages?: Array<{ title?: string }> };
    };
    const subTitles = (listData.query?.allpages ?? [])
      .map((p) => p.title)
      .filter((t): t is string => Boolean(t));

    const extracts = await Promise.all(
      subTitles.map(async (subTitle) => {
        const body = await fetchWikisourceExtract(subTitle);
        if (!body || body.length < 80) return "";
        const chapterHeading = subTitle.includes("/")
          ? subTitle.split("/").slice(1).join(" / ")
          : subTitle;
        return `${chapterHeading}\n\n${body}`;
      })
    );
    for (const part of extracts) {
      if (part) subParts.push(part);
    }
  }

  const combined = clampText(subParts.join("\n\n"));
  if (combined.length < 80) {
    throw new Error("Teks lengkap belum tersedia di Wikisource untuk karya ini.");
  }
  return { text: combined, resolvedUrl };
}

export async function GET(request: NextRequest) {
  if (!isAllowedSameOriginAssetRequest(request)) {
    return NextResponse.json(
      { error: "Akses pembacaan teks buku dari situs eksternal tidak diizinkan." },
      { status: 403 }
    );
  }

  const rl = await checkRateLimit(request, "book_text", 30, 60, true);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak permintaan baca buku. Coba lagi dalam ${rl.retryAfterSeconds} detik.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
    );
  }

  const provider = request.nextUrl.searchParams.get("provider");
  const id = (request.nextUrl.searchParams.get("id") || "").trim();
  const title = (request.nextUrl.searchParams.get("title") || "").trim();

  if (provider !== "gutenberg" && provider !== "ia" && provider !== "wikisource") {
    return NextResponse.json(
      { error: "Penyedia teks buku tidak valid." },
      { status: 400 }
    );
  }

  if ((provider === "gutenberg" || provider === "ia") && !VALID_ARCHIVE_ID.test(id)) {
    return NextResponse.json(
      { error: "ID arsip buku tidak valid." },
      { status: 400 }
    );
  }

  if (provider === "wikisource" && (!title || title.length > 200)) {
    return NextResponse.json(
      { error: "Judul Wikisource tidak valid." },
      { status: 400 }
    );
  }

  const cacheKey = `book:${provider}:${provider === "wikisource" ? title : id}`;

  const cached = await getCachedPdfEntry(cacheKey);
  if (cached?.extractedText && cached.extractedText.length >= 80) {
    return NextResponse.json(
      {
        text: cached.extractedText,
        charCount: cached.extractedText.length,
        source: provider,
        cached: true,
      },
      {
        status: 200,
        headers: {
          "X-Content-Type-Options": "nosniff",
          "X-SmartSari-Cache": "HIT",
          "Cache-Control": "private, max-age=86400",
        },
      }
    );
  }

  try {
    const result =
      provider === "wikisource"
        ? await fetchWikisourceBook(title)
        : await fetchArchiveText(id);

    await saveCachedPdfText(cacheKey, result.text, result.resolvedUrl, "archive");

    return NextResponse.json(
      {
        text: result.text,
        charCount: result.text.length,
        source: provider,
        cached: false,
      },
      {
        status: 200,
        headers: {
          "X-Content-Type-Options": "nosniff",
          "X-SmartSari-Cache": "MISS",
          "Cache-Control": "private, max-age=86400",
        },
      }
    );
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Gagal memuat teks buku dari sumber terbuka.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
