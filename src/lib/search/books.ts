import { computeQueryRelevance } from "@/lib/search/query-relevance";
import { dropDeadPdfLinks } from "@/lib/search/pdf-check";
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

interface ArchiveGutenbergDoc {
  identifier?: string;
  title?: string | string[];
  creator?: string | string[];
  year?: string | number;
  language?: string | string[];
  description?: string | string[];
  downloads?: number;
}

interface WikisourceSearchItem {
  title?: string;
  pageid?: number;
  snippet?: string;
}

interface ArchiveLendingDoc {
  identifier?: string;
  title?: string | string[];
  creator?: string | string[];
  year?: string | number;
  language?: string | string[];
  description?: string | string[];
  lending___availability?: string;
  collection?: string | string[];
}

interface GutendexResult {
  id?: number;
  title?: string;
  authors?: Array<{ name?: string; birth_year?: number | null; death_year?: number | null }>;
  translations?: Record<string, string[]>;
  copyright?: boolean | null;
  media_type?: string;
  formats?: Record<string, string>;
  languages?: string[];
  download_count?: number;
  summations?: string[];
}

interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  publisher?: string[];
  ebook_access?: string;
  ia?: string[];
  language?: string[];
  subject?: string[];
  first_sentence?: string[];
}

const NOVEL_SUBJECT_PATTERN =
  /\b(fiction|novel|romance|comedy|humor|mystery|detective|fantasy|horror|thriller|adventure|sastra|cerita|stories|literature|drama|young adult|juvenile)\b/i;

const INDONESIAN_TRADE_PUBLISHERS =
  /\b(gagasmedia|gramedia|bentang|mizan|republika|bukune|transmedia|agromedia|noura|falcon|bhuana ilmu populer|bip|diva press|laksana|mediakita|pustaka utama)\b/i;

function normalizeTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function toStringValue(val: string | string[] | undefined): string {
  if (!val) return "";
  return Array.isArray(val) ? val.join(" ") : String(val);
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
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
    // Tanpa PDF berarti pengguna hanya bisa membaca ringkasan — tandai
    // katalog agar tidak dihitung akses penuh.
    bookAccess: pdfUrl ? "free" : "catalog",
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

async function fetchGutenbergNovels(
  query: string,
  page: number
): Promise<JournalPaper[]> {
  const q = `(${query}) AND collection:gutenberg AND mediatype:texts`;
  const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&fl[]=identifier,title,creator,year,language,description,downloads&sort[]=downloads+desc&rows=12&page=${page}&output=json`;
  const res = await fetch(url, {
    headers: REQUEST_HEADERS,
    signal: AbortSignal.timeout(6500),
  });
  if (!res.ok) throw new Error(`Gutenberg IA HTTP ${res.status}`);
  const data = (await res.json()) as {
    response?: { docs?: ArchiveGutenbergDoc[] };
  };

  const items: JournalPaper[] = [];
  for (const doc of data.response?.docs ?? []) {
    const id = doc.identifier?.trim();
    const title = toStringValue(doc.title).trim();
    if (!id || !title) continue;

    const authors = Array.isArray(doc.creator)
      ? doc.creator.map((c) => c.trim()).filter(Boolean)
      : doc.creator
        ? [doc.creator.trim()]
        : [];
    const parsedYear = doc.year ? Number(doc.year) : NaN;
    const year = Number.isInteger(parsedYear) && parsedYear >= 1400 && parsedYear <= 2100 ? parsedYear : null;
    const rawDesc = stripHtmlTags(toStringValue(doc.description));
    const abstract =
      rawDesc.length >= 25
        ? rawDesc.slice(0, 600)
        : "Novel domain publik dari koleksi Project Gutenberg yang dapat dibaca langsung secara gratis di SmartSari.";
    const langRaw = toStringValue(doc.language).toLowerCase();
    const language = langRaw.includes("ind") ? "ID" : "EN";

    items.push({
      paperKey: `gutenberg:${id}`,
      title,
      authors,
      year,
      venue: "Project Gutenberg (Domain Publik)",
      publisher: "Project Gutenberg (Domain Publik)",
      source: "openalex",
      abstract,
      pdfUrl: null,
      textApiUrl: `/api/book/text?provider=gutenberg&id=${encodeURIComponent(id)}`,
      landingUrl: `https://archive.org/details/${encodeURIComponent(id)}`,
      doi: null,
      citations: null,
      openAccess: true,
      bookAccess: "free",
      language,
      contentType: "book",
      bookKind: "novel",
    });
  }
  return items;
}

async function fetchWikisourceNovels(query: string): Promise<JournalPaper[]> {
  const url = `https://id.wikisource.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srnamespace=0&srlimit=6&format=json`;
  const res = await fetch(url, {
    headers: REQUEST_HEADERS,
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`Wikisource HTTP ${res.status}`);
  const data = (await res.json()) as {
    query?: { search?: WikisourceSearchItem[] };
  };

  const seenRoots = new Set<string>();
  const items: JournalPaper[] = [];
  for (const hit of data.query?.search ?? []) {
    const rawTitle = (hit.title || "").trim();
    if (!rawTitle) continue;
    const rootTitle = rawTitle.includes("/") ? rawTitle.split("/")[0].trim() : rawTitle;
    const rootKey = normalizeTitle(rootTitle);
    if (seenRoots.has(rootKey)) continue;
    seenRoots.add(rootKey);

    const snippet = stripHtmlTags(hit.snippet || "");
    const abstract =
      snippet.length >= 20
        ? `${snippet} (Karya sastra domain publik Indonesia yang dapat dibaca langsung di SmartSari.)`
        : "Karya sastra domain publik Indonesia dari Wikisource yang dapat dibaca langsung secara gratis di SmartSari.";

    items.push({
      paperKey: `wikisource:${rootKey}`,
      title: rootTitle,
      authors: [],
      year: null,
      venue: "Wikisource Indonesia (Domain Publik)",
      publisher: "Wikisource Indonesia (Domain Publik)",
      source: "openalex",
      abstract,
      pdfUrl: null,
      textApiUrl: `/api/book/text?provider=wikisource&title=${encodeURIComponent(rootTitle)}`,
      landingUrl: `https://id.wikisource.org/wiki/${encodeURIComponent(rootTitle.replace(/ /g, "_"))}`,
      doi: null,
      citations: null,
      openAccess: true,
      bookAccess: "free",
      language: "ID",
      contentType: "book",
      bookKind: "novel",
    });
  }
  return items;
}

// Koleksi pinjam digital Internet Archive: buku berhak cipta yang
// dipinjamkan legal oleh IA (1 jam sampai 14 hari, butuh akun IA).
async function fetchArchiveLendingBooks(
  query: string,
  page: number
): Promise<JournalPaper[]> {
  const q = `(${query}) AND mediatype:texts AND access-restricted-item:true`;
  const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&fl[]=identifier,title,creator,year,language,description,lending___availability&sort[]=downloads+desc&rows=10&page=${page}&output=json`;
  const res = await fetch(url, {
    headers: REQUEST_HEADERS,
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) throw new Error(`IA Lending HTTP ${res.status}`);
  const data = (await res.json()) as {
    response?: { docs?: ArchiveLendingDoc[] };
  };

  const items: JournalPaper[] = [];
  for (const doc of data.response?.docs ?? []) {
    const id = doc.identifier?.trim();
    const title = toStringValue(doc.title).trim();
    if (!id || !title) continue;

    const authors = Array.isArray(doc.creator)
      ? doc.creator.map((c) => c.trim()).filter(Boolean)
      : doc.creator
        ? [doc.creator.trim()]
        : [];
    const parsedYear = doc.year ? Number(doc.year) : NaN;
    const year =
      Number.isInteger(parsedYear) && parsedYear >= 1400 && parsedYear <= 2100
        ? parsedYear
        : null;
    const rawDesc = stripHtmlTags(toStringValue(doc.description));
    const abstract =
      rawDesc.length >= 25
        ? rawDesc.slice(0, 600)
        : "Buku berhak cipta resmi yang dipinjamkan secara legal oleh Internet Archive (pinjam digital 1 jam sampai 14 hari, gratis dengan akun Internet Archive).";

    const langRaw = toStringValue(doc.language).toLowerCase();
    const language = /ind|id/.test(langRaw)
      ? "ID"
      : /eng/.test(langRaw)
        ? "EN"
        : null;

    items.push({
      paperKey: `ia-lending:${id}`,
      title,
      authors,
      year,
      venue: "Internet Archive (Pinjam Digital)",
      publisher: "Internet Archive (Pinjam Digital)",
      source: "openalex",
      abstract,
      pdfUrl: null,
      textApiUrl: null,
      landingUrl: `https://archive.org/details/${encodeURIComponent(id)}`,
      doi: null,
      citations: null,
      openAccess: false,
      bookAccess: "borrow",
      language,
      contentType: "book",
      bookKind: "book",
    });
  }
  return items;
}

// Katalog resmi Project Gutenberg lewat Gutendex: 75.000+ buku domain
// publik, dibaca penuh di SmartSari lewat teks Gutenberg.
async function fetchGutendexBooks(
  query: string,
  page: number
): Promise<JournalPaper[]> {
  const url = `https://gutendex.com/books/?search=${encodeURIComponent(query)}&page=${Math.min(page, 10)}`;
  const res = await fetch(url, {
    headers: REQUEST_HEADERS,
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error(`Gutendex HTTP ${res.status}`);
  const data = (await res.json()) as { results?: GutendexResult[] };

  const items: JournalPaper[] = [];
  for (const r of data.results ?? []) {
    const title = (r.title || "").trim();
    const gid = r.id;
    if (!gid || !title) continue;

    const authors = (r.authors ?? [])
      .map((a) => (a.name || "").trim())
      .filter(Boolean);
    // Tahun wajar dari rentang kehidupan pengarang (domain publik).
    const deathYear = r.authors?.[0]?.death_year ?? null;
    const year =
      deathYear && deathYear >= 1400 && deathYear <= 1950 ? null : deathYear;

    const textPlain = r.formats?.["text/plain; charset=us-ascii"] ||
      r.formats?.["text/plain"] ||
      null;
    const html = r.formats?.["text/html"] || null;
    const epub = r.formats?.["application/epub+zip"] || null;

    const sum = r.summations?.[0]?.trim();
    const abstract =
      sum && sum.length >= 25
        ? sum.slice(0, 600)
        : "Buku domain publik dari Project Gutenberg (75.000+ judul) yang dapat dibaca lengkap dan gratis di SmartSari.";

    const langs = (r.languages ?? []).map((l) => l.toLowerCase());
    const language = langs.includes("id") || langs.includes("ind")
      ? "ID"
      : langs.includes("en") || langs.includes("eng")
        ? "EN"
        : null;

    items.push({
      paperKey: `gutenberg:${gid}`,
      title,
      authors,
      year,
      venue: "Project Gutenberg (Domain Publik)",
      publisher: "Project Gutenberg (Domain Publik)",
      source: "openalex",
      abstract,
      pdfUrl: null,
      textApiUrl: `/api/book/text?provider=gutenberg&id=${encodeURIComponent(String(gid))}`,
      landingUrl:
        html ||
        textPlain ||
        epub ||
        `https://www.gutenberg.org/ebooks/${gid}`,
      doi: null,
      citations: null,
      openAccess: true,
      bookAccess: "free",
      language,
      contentType: "book",
      bookKind: "novel",
    });
  }
  return items;
}

async function fetchOpenLibraryBooks(
  query: string,
  page: number
): Promise<JournalPaper[]> {
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=10&page=${page}&fields=key,title,author_name,first_publish_year,publisher,ebook_access,ia,language,subject,first_sentence`;
  const res = await fetch(url, {
    headers: REQUEST_HEADERS,
    signal: AbortSignal.timeout(6500),
  });
  if (!res.ok) throw new Error(`OpenLibrary HTTP ${res.status}`);
  const data = (await res.json()) as { docs?: OpenLibraryDoc[] };

  const items: JournalPaper[] = [];
  for (const doc of data.docs ?? []) {
    const title = (doc.title || "").trim();
    const olKey = (doc.key || "").trim();
    if (!title || !olKey) continue;

    const authors = (doc.author_name ?? []).slice(0, 4);
    const publisher = doc.publisher?.[0] || "Open Library";
    const year = doc.first_publish_year ?? null;
    const subjects = (doc.subject ?? []).slice(0, 6);
    const subjectStr = subjects.join(", ");
    const isPublic = doc.ebook_access === "public" && Boolean(doc.ia?.[0]);
    // Pinjam digital legal Internet Archive (1 jam sampai 14 hari).
    const isBorrowable =
      !isPublic &&
      doc.ebook_access === "borrowable" &&
      Boolean(doc.ia?.[0]);
    const isNovel =
      NOVEL_SUBJECT_PATTERN.test(subjectStr) ||
      INDONESIAN_TRADE_PUBLISHERS.test(publisher) ||
      INDONESIAN_TRADE_PUBLISHERS.test((doc.publisher ?? []).join(" "));

    const firstSentence = doc.first_sentence?.[0]?.trim();
    const metaParts: string[] = [];
    if (firstSentence) metaParts.push(firstSentence);
    if (authors.length > 0 || publisher || year) {
      metaParts.push(
        `Karya ${authors.length > 0 ? `oleh ${authors.join(", ")}` : ""}${publisher ? `, diterbitkan oleh ${publisher}` : ""}${year ? ` (${year})` : ""}.`.replace(
          /\s+,/g,
          ","
        )
      );
    }
    if (subjects.length > 0) {
      metaParts.push(`Kategori: ${subjects.slice(0, 4).join(", ")}.`);
    }
    if (isBorrowable) {
      metaParts.push(
        "Bisa dipinjam digital gratis lewat Internet Archive (1 jam sampai 14 hari) memakai akun Internet Archive."
      );
    } else if (!isPublic) {
      metaParts.push(
        "Buku berhak cipta resmi. Lihat info lengkap di Open Library atau muat berkas pribadi Anda di pembaca SmartSari."
      );
    }

    const langs = (doc.language ?? []).map((l) => l.toLowerCase());
    const language = langs.includes("ind")
      ? "ID"
      : langs.includes("eng")
        ? "EN"
        : null;

    items.push({
      paperKey: `openlibrary:${olKey.replace(/^\/works\//, "")}`,
      title,
      authors,
      year,
      venue: publisher,
      publisher,
      source: "openalex",
      abstract: metaParts.join(" "),
      pdfUrl: null,
      textApiUrl:
        isPublic && doc.ia?.[0]
          ? `/api/book/text?provider=ia&id=${encodeURIComponent(doc.ia[0])}`
          : null,
      landingUrl: isBorrowable
        ? `https://archive.org/details/${encodeURIComponent(doc.ia![0])}`
        : `https://openlibrary.org${olKey}`,
      doi: null,
      citations: null,
      openAccess: isPublic,
      bookAccess: isPublic ? "free" : isBorrowable ? "borrow" : "catalog",
      language,
      contentType: "book",
      bookKind: isNovel ? "novel" : "book",
    });
  }
  return items;
}

const BOOK_ACCESS_RANK: Record<NonNullable<JournalPaper["bookAccess"]>, number> = {
  free: 3,
  borrow: 2,
  catalog: 1,
};

function mergeBookAccess(
  a: JournalPaper["bookAccess"],
  b: JournalPaper["bookAccess"]
): JournalPaper["bookAccess"] {
  if (!a) return b ?? null;
  if (!b) return a;
  return BOOK_ACCESS_RANK[a] >= BOOK_ACCESS_RANK[b] ? a : b;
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

  const tasks: Array<Promise<JournalPaper[]>> = [
    fetchOpenAlexBookType(query, "book", 16, page, params.yearFrom),
    fetchOpenAlexBookType(query, "book-chapter", 8, page, params.yearFrom),
    fetchGutendexBooks(query, page),
    // Gutenberg-via-IA dipertahankan sebagai cadangan bila Gutendex kosong.
    page === 1 ? fetchGutenbergNovels(query, page) : Promise.resolve([]),
    fetchOpenLibraryBooks(query, page),
    fetchArchiveLendingBooks(query, page),
  ];
  if (page === 1) {
    tasks.push(fetchWikisourceNovels(query));
  }

  const settled = await Promise.allSettled(tasks);

  let anyOk = false;
  const rawBooks: JournalPaper[] = [];
  for (const res of settled) {
    if (res.status === "fulfilled") {
      anyOk = true;
      rawBooks.push(...res.value);
    } else {
      console.warn("[SmartSari] Book/Novel source error:", res.reason);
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
          prev.bookKind === "novel" || book.bookKind === "novel"
            ? "novel"
            : prev.bookKind === "book" || book.bookKind === "book"
              ? "book"
              : "book-chapter",
        pdfUrl: prev.pdfUrl || book.pdfUrl,
        textApiUrl: prev.textApiUrl || book.textApiUrl,
        landingUrl: prev.landingUrl || book.landingUrl,
        openAccess: prev.openAccess || book.openAccess,
        bookAccess: mergeBookAccess(prev.bookAccess, book.bookAccess),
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

  // Hanya buku yang bisa dibaca penuh: PDF utuh, teks lengkap via API, atau
  // pinjaman digital. Buku katalog (ringkasan-saja) disembunyikan.
  let papers = Array.from(deduped.values()).filter(
    (b) =>
      Boolean(b.pdfUrl) ||
      Boolean(b.textApiUrl) ||
      b.bookAccess === "borrow"
  );

  if (params.pdfOnly) {
    papers = papers.filter((b) => Boolean(b.pdfUrl || b.textApiUrl));
  }
  if (params.yearFrom) {
    papers = papers.filter((b) => (b.year ?? 0) >= params.yearFrom!);
  }

  const relMap = new Map<string, ReturnType<typeof computeQueryRelevance>>();
  const qNorm = normalizeTitle(query);
  for (const b of papers) {
    relMap.set(b.paperKey, computeQueryRelevance(b, query));
  }

  papers.sort((a, b) => {
    const accessRank = (b: JournalPaper) =>
      b.bookAccess === "free" ? 2 : b.bookAccess === "borrow" ? 1 : 0;
    const aReadable = a.pdfUrl || a.textApiUrl ? 1 : 0;
    const bReadable = b.pdfUrl || b.textApiUrl ? 1 : 0;
    const aExactTitle = normalizeTitle(a.title).includes(qNorm) ? 1 : 0;
    const bExactTitle = normalizeTitle(b.title).includes(qNorm) ? 1 : 0;
    const aIsChapter = a.bookKind === "book-chapter" ? 1 : 0;
    const bIsChapter = b.bookKind === "book-chapter" ? 1 : 0;

    if (sort === "newest") {
      if ((b.year ?? 0) !== (a.year ?? 0)) return (b.year ?? 0) - (a.year ?? 0);
      if (bReadable !== aReadable) return bReadable - aReadable;
    } else if (sort === "citations" || sort === "impact") {
      if ((b.citations ?? 0) !== (a.citations ?? 0)) {
        return (b.citations ?? 0) - (a.citations ?? 0);
      }
      if (bReadable !== aReadable) return bReadable - aReadable;
    } else {
      // Strong exact-title match wins first (e.g. "kambing jantan", "sitti nurbaya", "sherlock holmes")
      if (bExactTitle !== aExactTitle) return bExactTitle - aExactTitle;
      // Buku yang bisa langsung dibaca selalu di atas yang hanya katalog.
      if (accessRank(b) !== accessRank(a)) return accessRank(b) - accessRank(a);
      if (bReadable !== aReadable) return bReadable - aReadable;
      if (aIsChapter !== bIsChapter) return aIsChapter - bIsChapter;
      const relA = relMap.get(a.paperKey)?.score ?? 0;
      const relB = relMap.get(b.paperKey)?.score ?? 0;
      if (relB !== relA) return relB - relA;
      if ((b.citations ?? 0) !== (a.citations ?? 0)) {
        return (b.citations ?? 0) - (a.citations ?? 0);
      }
    }
    return a.paperKey.localeCompare(b.paperKey);
  });

  // Buang PDF penerbit yang sudah mati (403/timeout) agar yang tampil
  // benar-benar bisa dibaca — hanya untuk kandidat teratas agar latensi aman.
  if (papers.length > 0) {
    papers = await dropDeadPdfLinks(papers, 12);
  }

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
