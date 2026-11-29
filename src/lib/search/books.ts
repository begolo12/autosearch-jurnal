import { computeQueryRelevance } from "@/lib/search/query-relevance";
import {
  cleanDoi,
  makePaperKey,
  reconstructOpenAlexAbstract,
} from "@/lib/search/sources";
import type {
  JournalPaper,
  SearchResponse,
  SortOption,
} from "@/lib/types";

const REQUEST_HEADERS = {
  "User-Agent": "SmartSari/2.0 (mailto:hello@smartsari.my.id)",
  Accept: "application/json",
};

interface OpenAlexBookWork {
  id?: string;
  title?: string;
  type?: string;
  publication_year?: number;
  cited_by_count?: number;
  doi?: string;
  language?: string;
  abstract_inverted_index?: Record<string, number[]>;
  open_access?: {
    is_oa?: boolean;
    oa_url?: string | null;
  };
  best_oa_location?: {
    pdf_url?: string | null;
    landing_page_url?: string | null;
    source?: {
      display_name?: string | null;
      host_organization_name?: string | null;
    } | null;
  } | null;
  primary_location?: {
    pdf_url?: string | null;
    landing_page_url?: string | null;
    source?: {
      display_name?: string | null;
      host_organization_name?: string | null;
    } | null;
  } | null;
  authorships?: Array<{
    author?: { display_name?: string };
  }>;
}

function normalizeTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function normalizeBookWork(work: OpenAlexBookWork): JournalPaper | null {
  const title = (work.title || "").replace(/<[^>]+>/g, "").trim();
  if (!title) return null;

  const doi = cleanDoi(work.doi);
  const authors = (work.authorships ?? [])
    .map((a) => a.author?.display_name?.trim())
    .filter((name): name is string => Boolean(name));

  const publisher =
    work.primary_location?.source?.host_organization_name ||
    work.primary_location?.source?.display_name ||
    work.best_oa_location?.source?.host_organization_name ||
    work.best_oa_location?.source?.display_name ||
    "Penerbit Akses Terbuka";

  const oaUrl = work.open_access?.oa_url ?? null;
  const pdfUrl =
    work.best_oa_location?.pdf_url ||
    work.primary_location?.pdf_url ||
    (oaUrl && /\.pdf(\?|$)/i.test(oaUrl) ? oaUrl : null);

  const landingUrl =
    work.primary_location?.landing_page_url ||
    work.best_oa_location?.landing_page_url ||
    oaUrl ||
    (doi ? `https://doi.org/${doi}` : null);

  const abstract = reconstructOpenAlexAbstract(work.abstract_inverted_index);
  const bookKind: "book" | "book-chapter" =
    work.type === "book-chapter" ? "book-chapter" : "book";

  return {
    paperKey: makePaperKey("openalex-book", doi, title, work.id),
    title,
    authors,
    year: work.publication_year ?? null,
    venue: publisher,
    publisher,
    source: "openalex",
    abstract,
    pdfUrl,
    landingUrl,
    doi,
    citations: work.cited_by_count ?? null,
    openAccess: true,
    language: work.language ? work.language.toUpperCase() : null,
    contentType: "book",
    bookKind,
  };
}

async function fetchOpenAlexBookType(
  query: string,
  bookType: "book" | "book-chapter",
  perPage: number,
  page: number,
  yearFrom?: number | null
): Promise<JournalPaper[]> {
  const url = new URL("https://api.openalex.org/works");
  url.searchParams.set("search", query);
  const filters = [`type:${bookType}`, "open_access.is_oa:true"];
  if (yearFrom) {
    filters.push(`publication_year:>=${yearFrom}`);
  }
  url.searchParams.set("filter", filters.join(","));
  url.searchParams.set("per-page", String(perPage));
  url.searchParams.set("page", String(page));
  url.searchParams.set(
    "select",
    "id,title,type,publication_year,cited_by_count,doi,language,abstract_inverted_index,open_access,best_oa_location,primary_location,authorships"
  );
  url.searchParams.set("mailto", "hello@smartsari.my.id");

  const res = await fetch(url.toString(), {
    headers: REQUEST_HEADERS,
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) {
    throw new Error(`OpenAlex Books HTTP ${res.status}`);
  }

  const data = (await res.json()) as { results?: OpenAlexBookWork[] };
  return (data.results ?? [])
    .map(normalizeBookWork)
    .filter((item): item is JournalPaper => Boolean(item));
}

export async function searchOpenAccessBooks(params: {
  query: string;
  pdfOnly?: boolean;
  yearFrom?: number | null;
  sort?: SortOption;
  page?: number;
}): Promise<SearchResponse> {
  const query = params.query.trim();
  const page = Math.min(5, Math.max(1, params.page ?? 1));
  const sort = params.sort ?? "relevance";

  const settled = await Promise.allSettled([
    fetchOpenAlexBookType(query, "book", 24, page, params.yearFrom),
    fetchOpenAlexBookType(query, "book-chapter", 16, page, params.yearFrom),
  ]);

  let anyOk = false;
  const rawBooks: JournalPaper[] = [];
  for (const res of settled) {
    if (res.status === "fulfilled") {
      anyOk = true;
      rawBooks.push(...res.value);
    } else {
      console.warn("[SmartSari] OpenAlex book search error:", res.reason);
    }
  }

  const deduped = new Map<string, JournalPaper>();
  const titleIndex = new Map<string, string>();

  for (const book of rawBooks) {
    const doiKey = book.doi ? `doi:${book.doi.toLowerCase()}` : null;
    const titleKey = `t:${normalizeTitle(book.title)}`;
    const existingKey =
      (doiKey && deduped.has(doiKey) ? doiKey : null) ||
      titleIndex.get(titleKey) ||
      null;

    if (existingKey && deduped.has(existingKey)) {
      const prev = deduped.get(existingKey)!;
      deduped.set(existingKey, {
        ...prev,
        bookKind:
          prev.bookKind === "book" || book.bookKind === "book"
            ? "book"
            : "book-chapter",
        pdfUrl: prev.pdfUrl || book.pdfUrl,
        landingUrl: prev.landingUrl || book.landingUrl,
        abstract:
          (prev.abstract?.length ?? 0) >= (book.abstract?.length ?? 0)
            ? prev.abstract
            : book.abstract,
        citations: Math.max(prev.citations ?? 0, book.citations ?? 0),
      });
    } else {
      const key = doiKey || titleKey || book.paperKey;
      deduped.set(key, book);
      titleIndex.set(titleKey, key);
    }
  }

  let papers = Array.from(deduped.values()).filter(
    (b) => Boolean(b.pdfUrl) || (b.abstract?.trim().length ?? 0) >= 30
  );

  if (params.pdfOnly) {
    papers = papers.filter((b) => Boolean(b.pdfUrl));
  }
  if (params.yearFrom) {
    papers = papers.filter((b) => (b.year ?? 0) >= params.yearFrom!);
  }

  const relMap = new Map<string, ReturnType<typeof computeQueryRelevance>>();
  for (const b of papers) {
    relMap.set(b.paperKey, computeQueryRelevance(b, query));
  }

  papers.sort((a, b) => {
    const aHasPdf = a.pdfUrl ? 1 : 0;
    const bHasPdf = b.pdfUrl ? 1 : 0;
    const aIsFullBook = a.bookKind === "book" ? 1 : 0;
    const bIsFullBook = b.bookKind === "book" ? 1 : 0;

    if (sort === "newest") {
      if ((b.year ?? 0) !== (a.year ?? 0)) return (b.year ?? 0) - (a.year ?? 0);
      if (bHasPdf !== aHasPdf) return bHasPdf - aHasPdf;
    } else if (sort === "citations" || sort === "impact") {
      if ((b.citations ?? 0) !== (a.citations ?? 0)) {
        return (b.citations ?? 0) - (a.citations ?? 0);
      }
      if (bHasPdf !== aHasPdf) return bHasPdf - aHasPdf;
    } else {
      // Relevance: prioritize direct PDF + full books + query relevance + citations
      if (bHasPdf !== aHasPdf) return bHasPdf - aHasPdf;
      if (bIsFullBook !== aIsFullBook) return bIsFullBook - aIsFullBook;
      const relA = relMap.get(a.paperKey)?.score ?? 0;
      const relB = relMap.get(b.paperKey)?.score ?? 0;
      if (relB !== relA) return relB - relA;
      if ((b.citations ?? 0) !== (a.citations ?? 0)) {
        return (b.citations ?? 0) - (a.citations ?? 0);
      }
    }
    return a.paperKey.localeCompare(b.paperKey);
  });

  return {
    query,
    contentType: "book",
    total: papers.length,
    papers,
    sourceStats: [
      {
        source: "openalex",
        count: papers.length,
        ok: anyOk,
        ...(anyOk ? {} : { error: "Katalog buku sedang tidak tersedia" }),
      },
    ],
    page,
    hasMore: papers.length >= 16,
  };
}
