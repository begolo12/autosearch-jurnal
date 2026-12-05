import { dropDeadPdfLinks } from "@/lib/search/pdf-check";
import {
  computeQueryRelevance,
  isDoiQuery,
} from "@/lib/search/query-relevance";
import {
  searchCrossrefByTiers,
  searchEuropePmcByTiers,
  searchOpenAlexByTiers,
} from "@/lib/search/sources";
import {
  TIER_PRIORITY_ORDER,
  type JournalPaper,
  type JournalTier,
  type SearchResponse,
  type SearchSource,
  type SortOption,
  type SourceStat,
} from "@/lib/types";

const ALL_SOURCES: SearchSource[] = ["openalex", "europepmc", "crossref"];

function normalizeTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function tierRank(tier?: JournalTier): number {
  if (!tier) return 999;
  const idx = TIER_PRIORITY_ORDER.indexOf(tier);
  return idx === -1 ? 999 : idx;
}

function mergePapers(existing: JournalPaper, incoming: JournalPaper): JournalPaper {
  const existingRank = tierRank(existing.journalMetrics?.primaryTier);
  const incomingRank = tierRank(incoming.journalMetrics?.primaryTier);
  const bestMetrics =
    existingRank < incomingRank
      ? existing.journalMetrics
      : incomingRank < existingRank
        ? incoming.journalMetrics
        : (existing.journalMetrics?.impactFactor ?? 0) >=
            (incoming.journalMetrics?.impactFactor ?? 0)
          ? existing.journalMetrics
          : incoming.journalMetrics;

  return {
    ...existing,
    pdfUrl: existing.pdfUrl || incoming.pdfUrl,
    landingUrl: existing.landingUrl || incoming.landingUrl,
    doi: existing.doi || incoming.doi,
    venue: existing.venue || incoming.venue,
    year: existing.year ?? incoming.year,
    language: existing.language || incoming.language,
    journalMetrics: bestMetrics,
    authors:
      existing.authors.length >= incoming.authors.length
        ? existing.authors
        : incoming.authors,
    abstract:
      (existing.abstract?.length ?? 0) >= (incoming.abstract?.length ?? 0)
        ? existing.abstract
        : incoming.abstract,
    citations:
      Math.max(existing.citations ?? -1, incoming.citations ?? -1) >= 0
        ? Math.max(existing.citations ?? 0, incoming.citations ?? 0)
        : null,
    openAccess: existing.openAccess || incoming.openAccess,
  };
}

export async function aggregateJournalSearch(params: {
  query: string;
  sources?: SearchSource[];
  tiers?: JournalTier[];
  pdfOnly?: boolean;
  yearFrom?: number | null;
  sort?: SortOption;
  page?: number;
}): Promise<SearchResponse> {
  const query = params.query.trim();
  const page = Math.min(5, Math.max(1, params.page ?? 1));
  const activeSources =
    params.sources && params.sources.length > 0 ? params.sources : ALL_SOURCES;
  const activeTiers: JournalTier[] =
    params.tiers && params.tiers.length > 0
      ? params.tiers
      : [...TIER_PRIORITY_ORDER];

  const settled = await Promise.allSettled(
    activeSources.map(async (source) => {
      const papers =
        source === "openalex"
          ? await searchOpenAlexByTiers(
              query,
              activeTiers,
              28,
              Boolean(params.pdfOnly),
              page
            )
          : source === "europepmc"
            ? await searchEuropePmcByTiers(query, activeTiers, 16, page)
            : await searchCrossrefByTiers(query, activeTiers, 16, page);
      return { source, papers };
    })
  );

  const sourceStats: SourceStat[] = [];
  const rawPapers: JournalPaper[] = [];

  settled.forEach((result, idx) => {
    const source = activeSources[idx];
    if (result.status === "fulfilled") {
      sourceStats.push({
        source,
        count: result.value.papers.length,
        ok: true,
      });
      rawPapers.push(...result.value.papers);
    } else {
      console.warn("[SmartSari] Search source error:", source, result.reason);
      sourceStats.push({
        source,
        count: 0,
        ok: false,
        error: "Sumber sedang tidak tersedia",
      });
    }
  });

  const dedupedMap = new Map<string, JournalPaper>();
  const titleIndex = new Map<string, string>();

  for (const paper of rawPapers) {
    if (!paper.journalMetrics) continue;

    const doiKey = paper.doi ? `doi:${paper.doi.toLowerCase()}` : null;
    const titleKey = `t:${normalizeTitle(paper.title)}`;

    const existingKey =
      (doiKey && dedupedMap.has(doiKey) ? doiKey : null) ||
      titleIndex.get(titleKey) ||
      null;

    if (existingKey && dedupedMap.has(existingKey)) {
      const merged = mergePapers(dedupedMap.get(existingKey)!, paper);
      dedupedMap.set(existingKey, merged);
    } else {
      const key = doiKey || titleKey || paper.paperKey;
      dedupedMap.set(key, paper);
      titleIndex.set(titleKey, key);
    }
  }

  let papers = Array.from(dedupedMap.values());
  const directDoi = isDoiQuery(query);

  // Drop empty "zombie" results that have neither a PDF nor a usable abstract (>= 40 chars)
  if (!directDoi) {
    papers = papers.filter(
      (p) => Boolean(p.pdfUrl) || (p.abstract?.trim().length ?? 0) >= 40
    );
    // Hanya tampilkan hasil yang bisa dibaca penuh di pembaca: PDF utuh,
    // teks lengkap via API, atau pinjaman digital Internet Archive.
    // Buku katalog (ringkasan-saja) dan jurnal abstrak-saja disembunyikan
    // karena pengguna tidak bisa membaca isinya.
    papers = papers.filter(
      (p) =>
        Boolean(p.pdfUrl) ||
        Boolean(p.textApiUrl) ||
        p.bookAccess === "borrow"
    );
  }

  // Enforce minimum keyword relevance so loose Crossref/OR matches cannot inject off-topic articles
  const relevanceMap = new Map<string, ReturnType<typeof computeQueryRelevance>>();
  for (const p of papers) {
    relevanceMap.set(p.paperKey, computeQueryRelevance(p, query));
  }

  if (!directDoi && papers.length > 0) {
    const strictMatched = papers.filter((p) => {
      const rel = relevanceMap.get(p.paperKey)!;
      if (rel.totalCore === 0) return true;
      if (rel.totalCore === 1) return rel.matchedCore >= 1;
      return (
        rel.matchedAnchor ||
        rel.matchedCore >= Math.ceil(rel.totalCore * 0.75)
      );
    });

    if (strictMatched.length > 0) {
      papers = strictMatched;
    } else {
      papers = papers.filter((p) => {
        const rel = relevanceMap.get(p.paperKey)!;
        return rel.totalCore === 0 || rel.matchedCore >= 1;
      });
    }
  }

  if (params.pdfOnly) {
    papers = papers.filter((p) => Boolean(p.pdfUrl));
  }

  if (params.yearFrom) {
    papers = papers.filter((p) => (p.year ?? 0) >= params.yearFrom!);
  }

  const sort = params.sort ?? "relevance";
  // Primary sort: ALWAYS prioritize Q1 first, followed by Q2, Q3, Q4, SINTA1..SINTA6
  // Secondary sort is 100% deterministic with paperKey tie-breaker
  papers.sort((a, b) => {
    const rankDiff =
      tierRank(a.journalMetrics?.primaryTier) -
      tierRank(b.journalMetrics?.primaryTier);
    if (rankDiff !== 0) return rankDiff;

    const relA = relevanceMap.get(a.paperKey)?.score ?? 0;
    const relB = relevanceMap.get(b.paperKey)?.score ?? 0;
    const ifA = a.journalMetrics?.impactFactor ?? 0;
    const ifB = b.journalMetrics?.impactFactor ?? 0;
    const citA = a.citations ?? -1;
    const citB = b.citations ?? -1;
    const yrA = a.year ?? 0;
    const yrB = b.year ?? 0;

    if (sort === "impact") {
      if (ifB !== ifA) return ifB - ifA;
      if (relB !== relA) return relB - relA;
      if (citB !== citA) return citB - citA;
      return a.paperKey.localeCompare(b.paperKey);
    }
    if (sort === "newest") {
      if (yrB !== yrA) return yrB - yrA;
      if (relB !== relA) return relB - relA;
      if (ifB !== ifA) return ifB - ifA;
      return a.paperKey.localeCompare(b.paperKey);
    }
    if (sort === "citations") {
      if (citB !== citA) return citB - citA;
      if (ifB !== ifA) return ifB - ifA;
      return a.paperKey.localeCompare(b.paperKey);
    }

    const scoreA = (a.pdfUrl ? 2 : 0) + relA * 3;
    const scoreB = (b.pdfUrl ? 2 : 0) + relB * 3;
    if (Math.abs(scoreB - scoreA) > 0.001) return scoreB - scoreA;
    if (ifB !== ifA) return ifB - ifA;
    if (citB !== citA) return citB - citA;
    if (yrB !== yrA) return yrB - yrA;
    return a.paperKey.localeCompare(b.paperKey);
  });

  // Buang PDF penerbit yang sudah mati (403/timeout) agar yang tampil
  // benar-benar bisa dibaca — hanya untuk kandidat teratas agar latensi aman.
  if (!directDoi && papers.length > 0) {
    papers = await dropDeadPdfLinks(papers, 12);
  }

  const tierCounts: Partial<Record<JournalTier, number>> = {};
  for (const p of papers) {
    const t = p.journalMetrics?.primaryTier;
    if (t) {
      tierCounts[t] = (tierCounts[t] ?? 0) + 1;
    }
  }

  return {
    query,
    total: papers.length,
    papers,
    sourceStats,
    page,
    hasMore: page < 5 && rawPapers.length >= 15,
    tierCounts,
  };
}
