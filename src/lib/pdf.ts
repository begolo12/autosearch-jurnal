import dns from "node:dns/promises";
import net from "node:net";
import { extractText } from "unpdf";
import {
  getCachedPdfEntry,
  hashPdfUrl,
  hasCachedPdf,
  saveCachedPdfBuffer,
  saveCachedPdfText,
} from "@/lib/pdf-cache";

const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_EXTRACTED_CHARS = 30000;
const MAX_REDIRECT_HOPS = 5;
const ALLOWED_PORTS = new Set(["", "80", "443", "8080", "8443"]);

export class PdfFetchError extends Error {
  code:
    | "INVALID_URL"
    | "FETCH_FAILED"
    | "NOT_A_PDF"
    | "TOO_LARGE"
    | "PUBLISHER_UNAVAILABLE"
    | "PUBLISHER_BLOCKED";
  fallbackUrl?: string;

  constructor(
    code: PdfFetchError["code"],
    message: string,
    fallbackUrl?: string
  ) {
    super(message);
    this.code = code;
    this.fallbackUrl = fallbackUrl;
  }
}

function isPrivateIpv4Parts(a: number, b: number, c: number): boolean {
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 169 && b === 254) return true; // Link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && c === 2) return true; // TEST-NET-1
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking 198.18.0.0/15
  if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function expandIpv6Groups(rawIp: string): number[] | null {
  const withoutZone = rawIp.split("%")[0].toLowerCase();
  const lastColon = withoutZone.lastIndexOf(":");
  let normalized = withoutZone;

  // Convert embedded dotted IPv4 tail (e.g. ::ffff:127.0.0.1) into two 16-bit hex groups
  if (lastColon !== -1 && withoutZone.slice(lastColon + 1).includes(".")) {
    const v4Part = withoutZone.slice(lastColon + 1);
    const octets = v4Part.split(".").map((n) => Number(n));
    if (
      octets.length !== 4 ||
      octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)
    ) {
      return null;
    }
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    normalized = `${withoutZone.slice(0, lastColon)}:${hi}:${lo}`;
  }

  const halves = normalized.split("::");
  if (halves.length > 2) return null;

  const left = halves[0] ? halves[0].split(":").filter(Boolean) : [];
  const right = halves[1] ? halves[1].split(":").filter(Boolean) : [];
  const missing = 8 - (left.length + right.length);

  if (halves.length === 1 && missing !== 0) return null;
  if (halves.length === 2 && missing < 0) return null;

  const full =
    halves.length === 2
      ? [...left, ...Array<string>(missing).fill("0"), ...right]
      : left;

  if (full.length !== 8) return null;

  const groups = full.map((g) => parseInt(g, 16));
  if (groups.some((g) => Number.isNaN(g) || g < 0 || g > 0xffff)) return null;
  return groups;
}

function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
  const ipVersion = net.isIP(ip);

  if (ipVersion === 4) {
    const parts = ip.split(".").map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    return isPrivateIpv4Parts(parts[0], parts[1], parts[2]);
  }

  if (ipVersion === 6) {
    const g = expandIpv6Groups(ip);
    if (!g) return true;

    const allZeroExceptLast =
      g[0] === 0 &&
      g[1] === 0 &&
      g[2] === 0 &&
      g[3] === 0 &&
      g[4] === 0 &&
      g[5] === 0;

    // :: and ::1 and IPv4-compatible ::w.x.y.z
    if (allZeroExceptLast) return true;

    // ::ffff:0:0/96 (IPv4-mapped IPv6, whether dotted or hex like ::ffff:7f00:1)
    if (
      g[0] === 0 &&
      g[1] === 0 &&
      g[2] === 0 &&
      g[3] === 0 &&
      g[4] === 0 &&
      g[5] === 0xffff
    ) {
      return isPrivateIpv4Parts(g[6] >> 8, g[6] & 0xff, g[7] >> 8);
    }

    // 64:ff9b::/96 (NAT64)
    if (
      g[0] === 0x0064 &&
      g[1] === 0xff9b &&
      g[2] === 0 &&
      g[3] === 0 &&
      g[4] === 0 &&
      g[5] === 0
    ) {
      return isPrivateIpv4Parts(g[6] >> 8, g[6] & 0xff, g[7] >> 8);
    }

    // 2002::/16 (6to4)
    if (g[0] === 0x2002) {
      return isPrivateIpv4Parts(g[1] >> 8, g[1] & 0xff, g[2] >> 8);
    }

    // fc00::/7 (ULA)
    if ((g[0] & 0xfe00) === 0xfc00) return true;
    // fe80::/10 (link-local) & fec0::/10 (deprecated site-local)
    if ((g[0] & 0xffc0) === 0xfe80 || (g[0] & 0xffc0) === 0xfec0) return true;
    // ff00::/8 (multicast)
    if ((g[0] & 0xff00) === 0xff00) return true;
    // 100::/64 (discard-only)
    if (g[0] === 0x0100 && g[1] === 0 && g[2] === 0 && g[3] === 0) return true;
    // 2001:db8::/32 (documentation)
    if (g[0] === 0x2001 && g[1] === 0x0db8) return true;

    return false;
  }

  return false;
}

export function validateSafeExternalUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new PdfFetchError("INVALID_URL", "URL PDF tidak valid.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new PdfFetchError(
      "INVALID_URL",
      "Hanya protokol HTTP/HTTPS yang diizinkan."
    );
  }

  if (!ALLOWED_PORTS.has(parsed.port)) {
    throw new PdfFetchError(
      "INVALID_URL",
      "Port URL sumber PDF tidak diizinkan."
    );
  }

  if (parsed.username || parsed.password) {
    throw new PdfFetchError(
      "INVALID_URL",
      "URL dengan kredensial tersemat tidak diizinkan."
    );
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    isPrivateOrReservedIp(host)
  ) {
    throw new PdfFetchError(
      "INVALID_URL",
      "Akses ke alamat jaringan internal tidak diizinkan."
    );
  }

  return parsed;
}

async function assertSafeResolvedHost(url: URL): Promise<void> {
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new PdfFetchError(
        "INVALID_URL",
        "Akses ke alamat jaringan internal tidak diizinkan."
      );
    }
    return;
  }

  try {
    const records = await dns.lookup(host, { all: true });
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        throw new PdfFetchError(
          "INVALID_URL",
          "Akses ke alamat jaringan internal tidak diizinkan."
        );
      }
    }
  } catch (err) {
    if (err instanceof PdfFetchError) throw err;
    throw new PdfFetchError(
      "FETCH_FAILED",
      "Gagal memverifikasi host sumber PDF.",
      url.toString()
    );
  }
}

async function readResponseWithByteLimit(
  response: Response,
  rawUrl: string
): Promise<Buffer> {
  if (!response.body) {
    return Buffer.alloc(0);
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;

    totalBytes += value.byteLength;
    if (totalBytes > MAX_PDF_BYTES) {
      await reader.cancel().catch(() => {});
      throw new PdfFetchError(
        "TOO_LARGE",
        "Ukuran PDF melebihi batas 25 MB.",
        rawUrl
      );
    }
    chunks.push(value);
  }

  return Buffer.concat(chunks, totalBytes);
}

function detectHtmlFailureKind(
  finalUrl: string,
  htmlHead: string
): { code: "PUBLISHER_UNAVAILABLE" | "PUBLISHER_BLOCKED"; message: string } | null {
  const urlLower = finalUrl.toLowerCase();
  const textLower = htmlHead.toLowerCase();

  if (
    urlLower.includes("/cgi-sys/suspendedpage") ||
    textLower.includes("account suspended") ||
    textLower.includes("site suspended") ||
    textLower.includes("domain expired") ||
    textLower.includes("this account has been suspended") ||
    textLower.includes("service unavailable")
  ) {
    return {
      code: "PUBLISHER_UNAVAILABLE",
      message:
        "Situs penerbit sedang tidak aktif atau tidak dapat dijangkau dari server. Anda tetap dapat membaca abstrak di bawah atau membuka tautan sumber langsung.",
    };
  }

  if (
    textLower.includes("verifikasi keamanan") ||
    textLower.includes("just a moment...") ||
    textLower.includes("attention required! | cloudflare") ||
    textLower.includes("ddos-guard") ||
    textLower.includes("access denied") ||
    textLower.includes("checking your browser")
  ) {
    return {
      code: "PUBLISHER_BLOCKED",
      message:
        "Penerbit menerapkan pemeriksaan keamanan otomatis sehingga pratinjau langsung dibatasi. Buka tautan sumber di tab baru atau baca ringkasan di bawah.",
    };
  }

  return null;
}

function extractPdfCandidateUrlsFromHtml(
  html: string,
  baseUrl: string
): string[] {
  const candidates = new Set<string>();
  const addCandidate = (raw: string | undefined | null) => {
    if (!raw) return;
    const cleaned = raw.trim().replace(/&amp;/g, "&");
    if (!cleaned || cleaned.startsWith("javascript:") || cleaned.startsWith("#")) {
      return;
    }
    try {
      const resolved = new URL(cleaned, baseUrl).toString();
      if (resolved === baseUrl) return;
      validateSafeExternalUrl(resolved);
      candidates.add(resolved);
    } catch {
      // Ignore invalid or unsafe candidate URLs
    }
  };

  // 1. Standard HighWire / OJS / Google Scholar meta tag
  const metaMatches = html.matchAll(
    /<meta\b[^>]*\bname=["']citation_pdf_url["'][^>]*>/gi
  );
  for (const m of metaMatches) {
    const contentMatch = m[0].match(/\bcontent=["']([^"']+)["']/i);
    if (contentMatch?.[1]) addCandidate(contentMatch[1]);
  }
  const metaReverseMatches = html.matchAll(
    /<meta\b[^>]*\bcontent=["']([^"']+)["'][^>]*\bname=["']citation_pdf_url["'][^>]*>/gi
  );
  for (const m of metaReverseMatches) {
    if (m[1]) addCandidate(m[1]);
  }

  // 2. OJS /article/view/<id>/<galley> -> /article/download/<id>/<galley>
  if (/\/article\/view\/\d+\/\d+/i.test(baseUrl)) {
    addCandidate(baseUrl.replace(/\/article\/view\//i, "/article/download/"));
  }

  // 3. Embedded PDF iframe/embed or direct OJS download / .pdf links
  const embedMatches = html.matchAll(
    /<(?:iframe|embed)\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi
  );
  for (const m of embedMatches) {
    const src = m[1];
    if (src && (/\.pdf(\?|$|#)/i.test(src) || /\/article\/download\//i.test(src))) {
      addCandidate(src);
    }
  }

  const linkMatches = html.matchAll(
    /<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi
  );
  for (const m of linkMatches) {
    const href = m[1];
    if (
      href &&
      (/\/article\/download\/\d+\/\d+/i.test(href) || /\.pdf(\?|$|#)/i.test(href))
    ) {
      addCandidate(href);
    }
    if (candidates.size >= 3) break;
  }

  return Array.from(candidates).slice(0, 3);
}

export async function fetchPdfBuffer(
  rawUrl: string,
  options?: { timeoutMs?: number; allowHtmlExtraction?: boolean }
): Promise<Buffer> {
  const timeoutMs = options?.timeoutMs ?? 14000;
  const allowHtmlExtraction = options?.allowHtmlExtraction ?? true;

  let currentUrl = validateSafeExternalUrl(rawUrl);
  await assertSafeResolvedHost(currentUrl);

  let response: Response | null = null;
  for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
    try {
      response = await fetch(currentUrl.toString(), {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          Accept: "application/pdf,application/octet-stream;q=0.9,*/*;q=0.8",
          "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
        },
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new PdfFetchError(
        "PUBLISHER_UNAVAILABLE",
        "Server penerbit tidak merespons tepat waktu. Anda tetap dapat membaca abstrak di bawah atau membuka tautan langsung di tab baru.",
        currentUrl.toString()
      );
    }

    if (
      response.status === 301 ||
      response.status === 302 ||
      response.status === 303 ||
      response.status === 307 ||
      response.status === 308
    ) {
      await response.body?.cancel().catch(() => {});
      const location = response.headers.get("location");
      if (!location || hop === MAX_REDIRECT_HOPS) {
        throw new PdfFetchError(
          "FETCH_FAILED",
          "Terlalu banyak pengalihan URL saat mengambil PDF.",
          rawUrl
        );
      }
      const nextRaw = new URL(location, currentUrl).toString();
      currentUrl = validateSafeExternalUrl(nextRaw);
      await assertSafeResolvedHost(currentUrl);
      continue;
    }

    break;
  }

  if (!response || !response.ok) {
    const status = response?.status ?? 502;
    await response?.body?.cancel().catch(() => {});
    if (status === 401 || status === 403) {
      throw new PdfFetchError(
        "PUBLISHER_BLOCKED",
        "Penerbit membatasi akses pratinjau langsung melalui server. Buka PDF di tab baru atau baca ringkasan di bawah.",
        currentUrl.toString()
      );
    }
    throw new PdfFetchError(
      "PUBLISHER_UNAVAILABLE",
      `Server penerbit mengembalikan status ${status}. Anda tetap dapat membaca abstrak di bawah atau membuka tautan sumber langsung.`,
      currentUrl.toString()
    );
  }

  const contentLength = Number(response.headers.get("content-length") || "0");
  if (contentLength > MAX_PDF_BYTES) {
    await response.body?.cancel().catch(() => {});
    throw new PdfFetchError(
      "TOO_LARGE",
      "Ukuran PDF melebihi batas 25 MB.",
      rawUrl
    );
  }

  const buffer = await readResponseWithByteLimit(response, rawUrl);
  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  const headerMagic = buffer.subarray(0, 5).toString("ascii");

  if (!headerMagic.startsWith("%PDF-") && !contentType.includes("application/pdf")) {
    const htmlHead = buffer.subarray(0, 8192).toString("utf8");
    const failureKind = detectHtmlFailureKind(currentUrl.toString(), htmlHead);
    if (failureKind) {
      throw new PdfFetchError(
        failureKind.code,
        failureKind.message,
        currentUrl.toString()
      );
    }

    if (
      allowHtmlExtraction &&
      (contentType.includes("text/html") || htmlHead.includes("<html") || htmlHead.includes("<!doctype"))
    ) {
      const fullHtml = buffer.subarray(0, 262144).toString("utf8");
      const candidates = extractPdfCandidateUrlsFromHtml(
        fullHtml,
        currentUrl.toString()
      );
      for (const candidate of candidates.slice(0, 2)) {
        try {
          return await fetchPdfBuffer(candidate, {
            timeoutMs: 9000,
            allowHtmlExtraction: false,
          });
        } catch {
          // Try next extracted PDF candidate
        }
      }
    }

    throw new PdfFetchError(
      "NOT_A_PDF",
      "Tautan penerbit mengarah ke halaman web artikel, bukan berkas PDF langsung. Buka di tab baru atau baca ringkasan di bawah.",
      currentUrl.toString()
    );
  }

  return buffer;
}

function cleanDoiForMirror(doi: string): string {
  return doi
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
    .replace(/^doi:\s*/i, "");
}

async function fetchUnpaywallMirrors(doi: string): Promise<string[]> {
  try {
    const clean = cleanDoiForMirror(doi);
    if (!clean) return [];

    const res = await fetch(
      `https://api.unpaywall.org/v2/${encodeURIComponent(clean)}?email=hello@smartsari.my.id`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return [];

    const data = (await res.json()) as {
      best_oa_location?: { url_for_pdf?: string };
      oa_locations?: Array<{ url_for_pdf?: string }>;
    };

    const urls = new Set<string>();
    if (data.best_oa_location?.url_for_pdf) {
      urls.add(data.best_oa_location.url_for_pdf);
    }
    for (const loc of data.oa_locations ?? []) {
      if (loc.url_for_pdf) urls.add(loc.url_for_pdf);
      if (urls.size >= 3) break;
    }
    return Array.from(urls);
  } catch {
    return [];
  }
}

async function fetchOpenAlexPdfMirrors(doi: string): Promise<string[]> {
  try {
    const clean = cleanDoiForMirror(doi);
    if (!clean) return [];

    const res = await fetch(
      `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(clean)}?select=best_oa_location,locations,open_access&mailto=hello@smartsari.my.id`,
      {
        headers: { "User-Agent": "SmartSari/2.0 (mailto:hello@smartsari.my.id)" },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) return [];

    const data = (await res.json()) as {
      best_oa_location?: { pdf_url?: string | null };
      locations?: Array<{ pdf_url?: string | null }>;
      open_access?: { oa_url?: string | null };
    };

    const urls = new Set<string>();
    if (data.best_oa_location?.pdf_url) {
      urls.add(data.best_oa_location.pdf_url);
    }
    for (const loc of data.locations ?? []) {
      if (loc.pdf_url) urls.add(loc.pdf_url);
      if (urls.size >= 3) break;
    }
    if (
      urls.size < 3 &&
      data.open_access?.oa_url &&
      data.open_access.oa_url.toLowerCase().includes(".pdf")
    ) {
      urls.add(data.open_access.oa_url);
    }
    return Array.from(urls);
  } catch {
    return [];
  }
}

async function fetchSemanticScholarPdfMirror(doi: string): Promise<string[]> {
  try {
    const clean = cleanDoiForMirror(doi);
    if (!clean) return [];

    const res = await fetch(
      `https://api.semanticscholar.org/graph/v1/paper/DOI:${encodeURIComponent(clean)}?fields=openAccessPdf`,
      {
        headers: { "User-Agent": "SmartSari/2.0 (mailto:hello@smartsari.my.id)" },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) return [];

    const data = (await res.json()) as {
      openAccessPdf?: { url?: string | null } | null;
    };
    return data.openAccessPdf?.url ? [data.openAccessPdf.url] : [];
  } catch {
    return [];
  }
}

export type PdfSourceKind = "cache" | "direct" | "mirror" | "archive";

export interface PdfResolutionResult {
  buffer: Buffer;
  resolvedUrl: string;
  sourceKind: PdfSourceKind;
  cacheHit: boolean;
  cachedText?: string | null;
}

const inFlightPdfFetches = new Map<string, Promise<PdfResolutionResult>>();

async function fetchWaybackPdfUrl(rawUrl: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://archive.org/wayback/available?url=${encodeURIComponent(rawUrl)}`,
      {
        headers: {
          "User-Agent": "SmartSari/2.0 (mailto:hello@smartsari.my.id)",
        },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) return null;

    const data = (await res.json()) as {
      archived_snapshots?: {
        closest?: {
          available?: boolean;
          status?: string;
          timestamp?: string;
        };
      };
    };
    const closest = data.archived_snapshots?.closest;
    if (closest?.available && closest.status === "200" && closest.timestamp) {
      return `https://web.archive.org/web/${closest.timestamp}id_/${rawUrl}`;
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchPdfWithFallbacksDetailed(
  primaryUrl: string,
  doi?: string | null,
  options?: { skipCache?: boolean; timeoutMs?: number }
): Promise<PdfResolutionResult> {
  validateSafeExternalUrl(primaryUrl);

  if (!options?.skipCache) {
    const cached = await getCachedPdfEntry(primaryUrl);
    if (cached?.buffer) {
      return {
        buffer: cached.buffer,
        resolvedUrl: cached.resolvedUrl,
        sourceKind: "cache",
        cacheHit: true,
        cachedText: cached.extractedText,
      };
    }
  }

  const key = hashPdfUrl(primaryUrl);
  const existingFlight = !options?.skipCache
    ? inFlightPdfFetches.get(key)
    : undefined;
  if (existingFlight) {
    return existingFlight;
  }

  const runFetch = (async (): Promise<PdfResolutionResult> => {
    try {
      const buffer = await fetchPdfBuffer(primaryUrl, {
        timeoutMs: options?.timeoutMs ?? 22000,
        allowHtmlExtraction: true,
      });
      await saveCachedPdfBuffer({
        sourceUrl: primaryUrl,
        resolvedUrl: primaryUrl,
        sourceKind: "direct",
        buffer,
      });
      return {
        buffer,
        resolvedUrl: primaryUrl,
        sourceKind: "direct",
        cacheHit: false,
      };
    } catch (primaryErr) {
      if (
        primaryErr instanceof PdfFetchError &&
        primaryErr.code === "INVALID_URL"
      ) {
        throw primaryErr;
      }

      if (doi) {
        const mirrorResults = await Promise.allSettled([
          fetchUnpaywallMirrors(doi),
          fetchOpenAlexPdfMirrors(doi),
          fetchSemanticScholarPdfMirror(doi),
        ]);

        const mirrors = new Set<string>();
        for (const result of mirrorResults) {
          if (result.status === "fulfilled") {
            for (const url of result.value) {
              if (url && url !== primaryUrl) mirrors.add(url);
            }
          }
        }

        for (const mirror of Array.from(mirrors).slice(0, 3)) {
          try {
            const buffer = await fetchPdfBuffer(mirror, {
              timeoutMs: 10000,
              allowHtmlExtraction: true,
            });
            await saveCachedPdfBuffer({
              sourceUrl: primaryUrl,
              resolvedUrl: mirror,
              sourceKind: "mirror",
              buffer,
            });
            return {
              buffer,
              resolvedUrl: mirror,
              sourceKind: "mirror",
              cacheHit: false,
            };
          } catch {
            // Try next open-access mirror
          }
        }
      }

      // Archival preservation fallback ONLY for unreachable/dead/suspended hosts
      // (NEVER when publisher explicitly blocked via 401/403/CAPTCHA/WAF).
      const isBlockedByPublisher =
        primaryErr instanceof PdfFetchError &&
        primaryErr.code === "PUBLISHER_BLOCKED";
      if (!isBlockedByPublisher) {
        const wbUrl = await fetchWaybackPdfUrl(primaryUrl);
        if (wbUrl) {
          try {
            const buffer = await fetchPdfBuffer(wbUrl, {
              timeoutMs: 12000,
              allowHtmlExtraction: false,
            });
            await saveCachedPdfBuffer({
              sourceUrl: primaryUrl,
              resolvedUrl: wbUrl,
              sourceKind: "archive",
              buffer,
            });
            return {
              buffer,
              resolvedUrl: wbUrl,
              sourceKind: "archive",
              cacheHit: false,
            };
          } catch {
            // Fall through to primaryErr
          }
        }
      }

      throw primaryErr;
    }
  })();

  inFlightPdfFetches.set(key, runFetch);
  try {
    return await runFetch;
  } finally {
    inFlightPdfFetches.delete(key);
  }
}

export async function fetchPdfWithFallbacks(
  primaryUrl: string,
  doi?: string | null
): Promise<Buffer> {
  const result = await fetchPdfWithFallbacksDetailed(primaryUrl, doi);
  return result.buffer;
}

export async function getOrExtractPdfText(
  primaryUrl: string,
  doi?: string | null,
  options?: { skipCache?: boolean }
): Promise<{ text: string; source: "pdf" | "europepmc"; cached: boolean }> {
  if (!options?.skipCache) {
    const cached = await getCachedPdfEntry(primaryUrl);
    if (cached?.extractedText && cached.extractedText.trim().length >= 80) {
      return {
        text: cached.extractedText,
        source: "pdf",
        cached: true,
      };
    }
  }

  try {
    const resolved = await fetchPdfWithFallbacksDetailed(
      primaryUrl,
      doi,
      options
    );
    const text = await extractPdfText(resolved.buffer);
    if (text && text.trim().length >= 80) {
      await saveCachedPdfText(
        primaryUrl,
        text,
        resolved.resolvedUrl,
        resolved.sourceKind
      );
      return {
        text,
        source: "pdf",
        cached: resolved.cacheHit,
      };
    }
    throw new PdfFetchError(
      "NOT_A_PDF",
      "Teks tidak dapat diekstrak dari PDF ini (kemungkinan berupa hasil pindaian gambar).",
      primaryUrl
    );
  } catch (err) {
    const pmcText = await fetchEuropePmcFullText(primaryUrl);
    if (pmcText && pmcText.trim().length >= 80) {
      await saveCachedPdfText(primaryUrl, pmcText, primaryUrl, "mirror");
      return {
        text: pmcText,
        source: "europepmc",
        cached: false,
      };
    }
    throw err;
  }
}

export async function prewarmPdfCache(
  items: Array<{ pdfUrl?: string | null; doi?: string | null }>
): Promise<void> {
  const candidates = items
    .filter((item): item is { pdfUrl: string; doi?: string | null } =>
      Boolean(item.pdfUrl && item.pdfUrl.trim().length > 0)
    )
    .slice(0, 3);

  if (candidates.length === 0) return;

  await Promise.allSettled(
    candidates.map(async (item) => {
      try {
        const alreadyCached = await hasCachedPdf(item.pdfUrl);
        if (alreadyCached) return;
        await fetchPdfWithFallbacksDetailed(item.pdfUrl, item.doi, {
          timeoutMs: 15000,
        });
      } catch {
        // Silent background prewarm
      }
    })
  );
}

export async function fetchEuropePmcFullText(
  pdfUrl?: string | null
): Promise<string | null> {
  if (!pdfUrl) return null;
  const match = pdfUrl.match(/PMC\d+/i);
  if (!match) return null;

  const pmcId = match[0].toUpperCase();
  try {
    const res = await fetch(
      `https://www.ebi.ac.uk/europepmc/webservices/rest/${pmcId}/fullTextXML`,
      {
        headers: {
          "User-Agent": "SmartSari/2.0 (mailto:hello@smartsari.my.id)",
        },
        signal: AbortSignal.timeout(12000),
      }
    );
    if (!res.ok) return null;

    const xml = await res.text();
    const cleaned = xml
      .replace(/<(ref-list|back)[\s\S]*?<\/\1>/gi, "")
      .replace(/<\/(p|title|sec|abstract)>/gi, "\n\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (cleaned.length < 200) return null;
    if (cleaned.length <= MAX_EXTRACTED_CHARS) return cleaned;
    return (
      cleaned.slice(0, MAX_EXTRACTED_CHARS) +
      "\n\n[Catatan: Teks lengkap dipotong karena melebihi batas panjang pemrosesan.]"
    );
  } catch {
    return null;
  }
}

export async function extractPdfText(buffer: Buffer): Promise<string> {
  const uint8 = new Uint8Array(buffer);
  const result = await extractText(uint8, { mergePages: true });
  const rawText = Array.isArray(result.text)
    ? result.text.join("\n\n")
    : String(result.text ?? "");

  const cleaned = rawText
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (cleaned.length <= MAX_EXTRACTED_CHARS) {
    return cleaned;
  }

  return (
    cleaned.slice(0, MAX_EXTRACTED_CHARS) +
    "\n\n[Catatan: Teks PDF dipotong karena melebihi batas panjang pemrosesan.]"
  );
}

export function sanitizeFilename(title: string, ext: string): string {
  const base = title
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 72);
  return `${base || "jurnal-akademik"}.${ext}`;
}
