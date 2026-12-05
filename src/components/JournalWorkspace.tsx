"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUp,
  BookOpen,
  Bookmark,
  Check,
  ChevronDown,
  Copy,
  FileDown,
  FileText,
  FolderOpen,
  HelpCircle,
  History,
  Loader2,
  LogOut,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Share2,
  SlidersHorizontal,
  Sun,
  Table2,
  Trash2,
  Upload,
  User,
  WifiOff,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import {
  GlossaryGuideView,
  QUICK_GLOSSARY_ITEMS,
} from "@/components/GlossaryGuideView";
import {
  MobileBottomNav,
  MobileFilterSheet,
  MobileTopBar,
} from "@/components/MobileAppShell";
import { PaperCard } from "@/components/PaperCard";
import { PwaRegistrar } from "@/components/PwaRegistrar";
import type { SettingsTabId } from "@/components/SettingsModal";

const AuthModal = dynamic(
  () => import("@/components/AuthModal").then((m) => m.AuthModal),
  { ssr: false }
);
const BibliographyCheckerModal = dynamic(
  () =>
    import("@/components/BibliographyCheckerModal").then(
      (m) => m.BibliographyCheckerModal
    ),
  { ssr: false }
);
const CitationNetworkModal = dynamic(
  () =>
    import("@/components/CitationNetworkModal").then(
      (m) => m.CitationNetworkModal
    ),
  { ssr: false }
);
const LiteratureMatrixModal = dynamic(
  () =>
    import("@/components/LiteratureMatrixModal").then(
      (m) => m.LiteratureMatrixModal
    ),
  { ssr: false }
);
const PdfReaderModal = dynamic(
  () => import("@/components/PdfReaderModal").then((m) => m.PdfReaderModal),
  { ssr: false }
);
const SettingsModal = dynamic(
  () => import("@/components/SettingsModal").then((m) => m.SettingsModal),
  { ssr: false }
);
import { FootnoteLinkedText } from "@/lib/footnote-links";
import { useDialogA11y } from "@/lib/use-dialog-a11y";
import { useBodyScrollLock } from "@/lib/use-scroll-lock";
import {
  DEFAULT_SEARCH_PREFS,
  getActiveResolvedTheme,
  getStoredAppearance,
  getStoredSearchPrefs,
  saveAppearance,
  type SearchDefaultPrefs,
} from "@/lib/appearance";
import {
  exportCitationsBib,
  exportCitationsRis,
  formatCitation,
  formatRelativeTimeId,
  parseReferenceFile,
} from "@/lib/citation";
import {
  clearAllLocalCache,
  getCachedBrief,
  getCachedMatrix,
  getCachedSearch,
  getUiSession,
  getWorkspaceSnapshot,
  notifyQuotaUpdated,
  patchUiSessionScroll,
  setCachedBrief,
  setCachedMatrix,
  setCachedSearch,
  setUiSession,
  setWorkspaceSnapshot,
  type UiNetworkSession,
  type UiReaderSession,
} from "@/lib/local-cache";
import {
  TIER_PRIORITY_ORDER,
  type AuthUser,
  type BookmarkRecord,
  type ConversionMode,
  type ConversionRecord,
  type DailyQuotaStatus,
  type JournalPaper,
  type JournalTier,
  type LiteratureMatrixResult,
  type ResearchProjectRecord,
  type SearchContentType,
  type SearchHistoryRecord,
  type SearchResearchBrief,
  type SearchResponse,
  type SearchSource,
  type SortOption,
} from "@/lib/types";
import {
  getClientCachedPdf,
  saveClientCachedPdf,
} from "@/lib/pdf-client-cache";
import { getSafeHttpUrl } from "@/lib/url";

type ActiveTab = "search" | "bookmarks" | "conversions" | "history" | "guide";
type TierPresetId = "all" | "q1" | "q1_q2" | "q1_q4" | "sinta";

const TIER_PRESETS: Array<{
  id: TierPresetId;
  label: string;
  tiers: JournalTier[];
}> = [
  { id: "all", label: "Semua Jurnal", tiers: [...TIER_PRIORITY_ORDER] },
  { id: "q1", label: "Internasional Terbaik", tiers: ["Q1"] },
  { id: "q1_q2", label: "Internasional Pilihan", tiers: ["Q1", "Q2"] },
  { id: "q1_q4", label: "Semua Internasional", tiers: ["Q1", "Q2", "Q3", "Q4"] },
  {
    id: "sinta",
    label: "Jurnal Indonesia",
    tiers: ["SINTA1", "SINTA2", "SINTA3", "SINTA4", "SINTA5", "SINTA6"],
  },
];

const ALL_SOURCES: Array<{ id: SearchSource; label: string }> = [
  { id: "openalex", label: "OpenAlex" },
  { id: "europepmc", label: "Europe PMC" },
  { id: "crossref", label: "Crossref" },
];

const RANK_SECTION_META: Record<
  JournalTier,
  { badge: string; title: string; priority?: boolean }
> = {
  Q1: {
    badge: "Q1",
    title: "Internasional Terbaik",
    priority: true,
  },
  Q2: { badge: "Q2", title: "Internasional Sangat Baik" },
  Q3: { badge: "Q3", title: "Internasional Baik" },
  Q4: { badge: "Q4", title: "Internasional Standar" },
  SINTA1: { badge: "SINTA 1", title: "Nasional Terbaik" },
  SINTA2: { badge: "SINTA 2", title: "Nasional Sangat Baik" },
  SINTA3: { badge: "SINTA 3", title: "Nasional Terakreditasi" },
  SINTA4: { badge: "SINTA 4", title: "Nasional Terakreditasi" },
  SINTA5: { badge: "SINTA 5", title: "Nasional Terakreditasi" },
  SINTA6: { badge: "SINTA 6", title: "Nasional Terakreditasi" },
};

const STARTER_SUGGESTIONS = [
  {
    query: "machine learning healthcare",
    label: "Kesehatan dan layanan medis",
    desc: "Diagnosis pasien, rekam medis digital, dan prediksi risiko penyakit.",
  },
  {
    query: "ekonomi digital UMKM",
    label: "Ekonomi digital dan UMKM",
    desc: "Pembayaran digital, toko online, dan daya saing usaha kecil.",
  },
  {
    query: "renewable energy policy",
    label: "Kebijakan energi bersih",
    desc: "Tenaga surya, energi ramah lingkungan, dan efisiensi listrik.",
  },
  {
    query: "psikologi pendidikan mahasiswa",
    label: "Motivasi belajar mahasiswa",
    desc: "Semangat belajar, kesehatan mental, dan prestasi di kampus.",
  },
];

const BOOK_STARTER_SUGGESTIONS = [
  {
    query: "sitti nurbaya",
    label: "Sitti Nurbaya",
    desc: "Novel klasik Indonesia karya Marah Rusli yang bisa dibaca gratis.",
  },
  {
    query: "sherlock holmes",
    label: "Sherlock Holmes",
    desc: "Kisah detektif klasik karya Arthur Conan Doyle dalam bahasa asli & terjemahan.",
  },
  {
    query: "ekonomi digital",
    label: "Ekonomi digital",
    desc: "Buku ajar dan referensi ekonomi digital akses terbuka.",
  },
  {
    query: "manajemen bisnis",
    label: "Manajemen bisnis",
    desc: "Buku panduan dan bahan ajar manajemen dari penerbit kampus.",
  },
];

const MODE_BADGE: Record<string, string> = {
  clean: "Teks Utuh",
  translate_id: "Terjemahan Indonesia",
  summary_id: "Ringkasan Poin",
};

function formatRelativeAge(iso: string, now: number): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return "";
  const mins = Math.max(0, Math.round((now - ts) / 60000));
  if (mins < 1) return "baru saja";
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return new Date(ts).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
  });
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function parseFilenameFromHeader(
  header: string | null,
  fallback: string
): string {
  if (!header) return fallback;
  const match = header.match(/filename="?([^"]+)"?/i);
  return match?.[1] || fallback;
}

export function JournalWorkspace() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("search");
  const [resolvedTheme, setResolvedTheme] = useState<"dark" | "light">("light");

  const [query, setQuery] = useState("");
  const [contentType, setContentType] = useState<SearchContentType>("journal");
  const [selectedSources, setSelectedSources] = useState<SearchSource[]>([
    "openalex",
    "europepmc",
    "crossref",
  ]);
  const [tierPreset, setTierPreset] = useState<TierPresetId>("all");
  const [pdfOnly, setPdfOnly] = useState(false);
  const [yearFrom, setYearFrom] = useState<string>("");
  const [sort, setSort] = useState<SortOption>("relevance");
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [showMobileFilterSheet, setShowMobileFilterSheet] = useState(false);

  const [searchResult, setSearchResult] = useState<SearchResponse | null>(null);
  const [searching, setSearching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchSyncBadge, setSearchSyncBadge] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [activeSearchCacheKey, setActiveSearchCacheKey] = useState<
    string | null
  >(null);

  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTabId | null>(null);
  const [searchPrefs, setSearchPrefs] =
    useState<SearchDefaultPrefs>(DEFAULT_SEARCH_PREFS);
  const [quotaStatus, setQuotaStatus] = useState<DailyQuotaStatus | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const pdfUploadInputRef = useRef<HTMLInputElement>(null);
  const refImportInputRef = useRef<HTMLInputElement>(null);
  const [importingRefs, setImportingRefs] = useState(false);
  const [showBibChecker, setShowBibChecker] = useState(false);
  const uploadedBlobUrlRef = useRef<string | null>(null);
  const [projects, setProjects] = useState<ResearchProjectRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null
  );
  const [showNewProjectInput, setShowNewProjectInput] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [creatingProject, setCreatingProject] = useState(false);

  const [selectedPapersMap, setSelectedPapersMap] = useState<
    Record<string, JournalPaper>
  >({});
  const [buildingMatrix, setBuildingMatrix] = useState(false);
  const [matrixResult, setMatrixResult] =
    useState<LiteratureMatrixResult | null>(null);
  const [activeMatrixKey, setActiveMatrixKey] = useState<string | null>(null);
  const [searchBrief, setSearchBrief] = useState<SearchResearchBrief | null>(
    null
  );
  const [activeBriefCacheKey, setActiveBriefCacheKey] = useState<string | null>(
    null
  );
  const [loadingBrief, setLoadingBrief] = useState(false);
  const [networkState, setNetworkState] = useState<UiNetworkSession | null>(
    null
  );
  const [exportingBibDocx, setExportingBibDocx] = useState(false);

  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);
  const [history, setHistory] = useState<SearchHistoryRecord[]>([]);
  const [conversions, setConversions] = useState<ConversionRecord[]>([]);
  const [loadingSidebar, setLoadingSidebar] = useState(true);

  const [historyFilter, setHistoryFilter] = useState("");
  const [bookmarksFilter, setBookmarksFilter] = useState("");
  const [conversionsFilter, setConversionsFilter] = useState("");
  const [showScrollTop, setShowScrollTop] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const sessionHydratedRef = useRef(false);
  const pendingRestoreSearchRef = useRef<{
    query: string;
    pdfOnly: boolean;
    tierPreset: TierPresetId;
    sources?: SearchSource[];
    contentType?: SearchContentType;
  } | null>(null);

  const [readerState, setReaderState] = useState<UiReaderSession | null>(null);

  const [downloadingPdfKey, setDownloadingPdfKey] = useState<string | null>(
    null
  );
  const [convertingKey, setConvertingKey] = useState<string | null>(null);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [resultFilter, setResultFilter] = useState("");
  const [isOffline, setIsOffline] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  useBodyScrollLock(showShortcutsModal);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestIndex, setSuggestIndex] = useState(-1);
  const [guideQuery, setGuideQuery] = useState("");
  const [guideOpenCount, setGuideOpenCount] = useState(0);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [copiedAllApa, setCopiedAllApa] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [historyRefTime, setHistoryRefTime] = useState(0);
  const [notice, setNotice] = useState<{
    type: "info" | "error" | "success";
    message: string;
    actionUrl?: string;
    actionLabel?: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    queueMicrotask(() => setIsOffline(!window.navigator.onLine));
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  useEffect(() => {
    if (activeTab === "search" && searchResult?.query) {
      document.title = `"${searchResult.query}" | SmartSari`;
    } else if (activeTab === "bookmarks") {
      document.title = `Tersimpan (${bookmarks.length}) | SmartSari`;
    } else if (activeTab === "conversions") {
      document.title = `File Word (${conversions.length}) | SmartSari`;
    } else if (activeTab === "history") {
      document.title = "Riwayat | SmartSari";
    } else if (activeTab === "guide") {
      document.title = "Panduan & Kamus Istilah | SmartSari";
    } else {
      document.title = "SmartSari by AirEvo | Pencarian Jurnal Ilmiah Mudah & Akurat";
    }
  }, [activeTab, searchResult?.query, bookmarks.length, conversions.length]);

  useEffect(() => {
    if (!notice || notice.type === "error" || notice.actionUrl) return;
    const timer = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!confirmClearHistory) return;
    const timer = setTimeout(() => setConfirmClearHistory(false), 4000);
    return () => clearTimeout(timer);
  }, [confirmClearHistory]);

  const resetToHome = useCallback(() => {
    setActiveTab("search");
    setSearchResult(null);
    setSearchBrief(null);
    setActiveSearchCacheKey(null);
    setActiveBriefCacheKey(null);
    setActiveMatrixKey(null);
    setMatrixResult(null);
    setReaderState(null);
    setNetworkState(null);
    setSearchSyncBadge(null);
    setSearchError(null);
    setQuery("");
    setSort(searchPrefs.defaultSort);
    setPdfOnly(searchPrefs.defaultPdfOnly);
    setTierPreset(searchPrefs.defaultTierPreset);
  }, [searchPrefs]);

  const openGuide = useCallback((term = "") => {
    setSettingsTab(null);
    setShowMobileFilterSheet(false);
    setShowFilterMenu(false);
    setGuideQuery(term);
    setGuideOpenCount((c) => c + 1);
    setActiveTab("guide");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const handleSearchPrefsChange = useCallback((next: SearchDefaultPrefs) => {
    setSearchPrefs(next);
    setSort(next.defaultSort);
    setPdfOnly(next.defaultPdfOnly);
    setTierPreset(next.defaultTierPreset);
  }, []);

  const handleReaderViewChange = useCallback(
    (view: {
      desktopView: "split" | "pdf" | "translate" | "chat" | "notes";
      mobileTab: "pdf" | "translate" | "chat" | "notes";
    }) => {
      setReaderState((prev) =>
        !prev ||
        (prev.desktopView === view.desktopView &&
          prev.mobileTab === view.mobileTab)
          ? prev
          : { ...prev, ...view }
      );
    },
    []
  );

  const handleNetworkStateChange = useCallback(
    (st: {
      trail: JournalPaper[];
      activeTab: "citing" | "references" | "related";
    }) => {
      setNetworkState((prev) =>
        !prev ||
        (prev.activeTab === st.activeTab &&
          prev.trail.length === st.trail.length &&
          prev.trail[prev.trail.length - 1]?.paperKey ===
            st.trail[st.trail.length - 1]?.paperKey)
          ? prev
          : { ...prev, trail: st.trail, activeTab: st.activeTab }
      );
    },
    []
  );

  const refreshQuota = useCallback(async () => {
    try {
      const res = await fetch("/api/quota", { cache: "no-store" });
      if (res.ok) {
        const qJson = (await res.json()) as DailyQuotaStatus;
        setQuotaStatus(qJson);
      }
    } catch {
      // Non-fatal
    }
  }, []);

  const reloadWorkspaceData = useCallback(async () => {
    try {
      const [meRes, pRes, bRes, hRes, cRes, qRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/projects"),
        fetch("/api/bookmarks"),
        fetch("/api/history"),
        fetch("/api/conversions"),
        fetch("/api/quota", { cache: "no-store" }),
      ]);

      let nextUser: AuthUser | null = null;
      let nextProjects: ResearchProjectRecord[] = [];
      let nextBookmarks: BookmarkRecord[] = [];
      let nextHistory: SearchHistoryRecord[] = [];
      let nextConversions: ConversionRecord[] = [];

      if (meRes.ok) {
        const meJson = (await meRes.json()) as { user?: AuthUser | null };
        nextUser = meJson.user ?? null;
        setAuthUser(nextUser);
      }
      if (pRes.ok) {
        const pJson = (await pRes.json()) as {
          projects?: ResearchProjectRecord[];
        };
        nextProjects = pJson.projects ?? [];
        setProjects(nextProjects);
      }
      if (bRes.ok) {
        const bJson = (await bRes.json()) as { bookmarks?: BookmarkRecord[] };
        nextBookmarks = bJson.bookmarks ?? [];
        setBookmarks(nextBookmarks);
      }
      if (hRes.ok) {
        const hJson = (await hRes.json()) as {
          history?: SearchHistoryRecord[];
        };
        nextHistory = hJson.history ?? [];
        setHistory(nextHistory);
      }
      if (cRes.ok) {
        const cJson = (await cRes.json()) as {
          conversions?: ConversionRecord[];
        };
        nextConversions = cJson.conversions ?? [];
        setConversions(nextConversions);
      }
      if (qRes.ok) {
        const qJson = (await qRes.json()) as DailyQuotaStatus;
        setQuotaStatus(qJson);
      }

      if (meRes.ok && bRes.ok && hRes.ok && cRes.ok) {
        setWorkspaceSnapshot({
          authUser: nextUser,
          projects: nextProjects,
          bookmarks: nextBookmarks,
          history: nextHistory,
          conversions: nextConversions,
        });
      }
    } catch {
      // Non-fatal
    } finally {
      setLoadingSidebar(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      const storedPrefs = getStoredSearchPrefs();
      setSearchPrefs(storedPrefs);

      const snap = getWorkspaceSnapshot();
      if (snap) {
        setAuthUser(snap.authUser);
        setProjects(snap.projects);
        setBookmarks(snap.bookmarks);
        setHistory(snap.history);
        setConversions(snap.conversions);
        setLoadingSidebar(false);
      }

      const urlParams = new URLSearchParams(window.location.search);
      const saved = getUiSession();

      const urlTab = urlParams.get("tab") as ActiveTab | null;
      const urlProject = urlParams.get("project");
      const urlQuery = urlParams.get("q");
      const urlTier = urlParams.get("tier") as TierPresetId | null;
      const urlPdf = urlParams.get("pdf");
      const urlYear = urlParams.get("year");
      const urlSort = urlParams.get("sort") as SortOption | null;
      const urlType = urlParams.get("type");
      const urlSrcParam = urlParams.get("src");
      const urlSources: SearchSource[] | null =
        urlSrcParam !== null
          ? urlSrcParam
              .split(",")
              .filter((s): s is SearchSource =>
                ALL_SOURCES.some((a) => a.id === s),
              )
          : null;

      if (saved) {
        setActiveTab(
          urlTab &&
            ["search", "bookmarks", "conversions", "history", "guide"].includes(urlTab)
            ? urlTab
            : saved.activeTab
        );
        setSelectedProjectId(urlProject ?? saved.selectedProjectId);
        setQuery(urlQuery ?? saved.query);
        if (saved.selectedSources?.length) {
          setSelectedSources(saved.selectedSources);
        }
        setTierPreset(urlTier ?? saved.tierPreset);
        setPdfOnly(urlPdf === "1" ? true : saved.pdfOnly);
        setYearFrom(urlYear ?? saved.yearFrom);
        setSort(urlSort ?? saved.sort);
        if (urlType === "book" || urlType === "journal") {
          setContentType(urlType);
        }
        if (urlSources) {
          setSelectedSources(urlSources);
        }
        setSelectedPapersMap(saved.selectedPapersMap ?? {});
        if (saved.readerState) setReaderState(saved.readerState);
        if (saved.networkState) setNetworkState(saved.networkState);

        let restoredSearch = false;
        let restoredQuery: string | null = null;
        let restoredType: SearchContentType | null = null;
        if (saved.activeSearchCacheKey) {
          const cached = getCachedSearch(saved.activeSearchCacheKey);
          if (cached) {
            setSearchResult(cached.data);
            setActiveSearchCacheKey(saved.activeSearchCacheKey);
            setSearchSyncBadge(null);
            restoredSearch = true;
            restoredQuery = cached.data.query ?? null;
            restoredType = cached.data.contentType ?? "journal";
          }
        }

        if (saved.activeBriefCacheKey) {
          const cachedBrief = getCachedBrief(saved.activeBriefCacheKey);
          if (cachedBrief) {
            setSearchBrief(cachedBrief);
            setActiveBriefCacheKey(saved.activeBriefCacheKey);
          }
        }

        if (saved.activeMatrixKey) {
          const cachedMatrix = getCachedMatrix(saved.activeMatrixKey);
          if (cachedMatrix) {
            setMatrixResult(cachedMatrix);
            setActiveMatrixKey(saved.activeMatrixKey);
          }
        }

        const effectiveQuery = (urlQuery ?? saved.query).trim();
        const effectiveTab =
          urlTab &&
          ["search", "bookmarks", "conversions", "history", "guide"].includes(urlTab)
            ? urlTab
            : saved.activeTab;

        // Link dengan q eksplisit harus mencari ulang bila hasil cache tidak cocok
        const restoredMismatch =
          restoredSearch &&
          !!urlQuery &&
          urlQuery.trim().length >= 2 &&
          ((restoredQuery ?? "").trim().toLowerCase() !==
            urlQuery.trim().toLowerCase() ||
            (urlType === "book" && restoredType !== "book") ||
            (urlType === "journal" && restoredType === "book") ||
            urlSources !== null);

        if (
          (!restoredSearch || restoredMismatch) &&
          effectiveTab === "search" &&
          effectiveQuery.length >= 2 &&
          (urlQuery || saved.activeSearchCacheKey)
        ) {
          pendingRestoreSearchRef.current = {
            query: effectiveQuery,
            pdfOnly: urlPdf === "1" ? true : saved.pdfOnly,
            tierPreset: urlTier ?? saved.tierPreset,
            sources: urlSources ?? undefined,
            contentType:
              urlType === "book" || urlType === "journal"
                ? urlType
                : undefined,
          };
        }

        if (
          saved.scrollY &&
          saved.scrollY > 0 &&
          !saved.readerState &&
          !saved.networkState &&
          !saved.activeMatrixKey
        ) {
          const targetY = saved.scrollY;
          requestAnimationFrame(() => window.scrollTo(0, targetY));
        }
      } else {
        setTierPreset(urlTier ?? storedPrefs.defaultTierPreset);
        setPdfOnly(urlPdf === "1" ? true : storedPrefs.defaultPdfOnly);
        setSort(urlSort ?? storedPrefs.defaultSort);
        if (urlType === "book" || urlType === "journal") {
          setContentType(urlType);
        }
        if (urlSources) {
          setSelectedSources(urlSources);
        }

        if (urlTab || urlQuery || urlProject) {
          if (
            urlTab &&
            ["search", "bookmarks", "conversions", "history", "guide"].includes(urlTab)
          ) {
            setActiveTab(urlTab);
          }
          if (urlProject) setSelectedProjectId(urlProject);
          if (urlYear) setYearFrom(urlYear);
          if (urlQuery && urlQuery.trim().length >= 2) {
            setQuery(urlQuery);
            pendingRestoreSearchRef.current = {
              query: urlQuery.trim(),
              pdfOnly: urlPdf === "1" ? true : storedPrefs.defaultPdfOnly,
              tierPreset: urlTier ?? storedPrefs.defaultTierPreset,
              sources: urlSources ?? undefined,
              contentType:
                urlType === "book" || urlType === "journal"
                  ? urlType
                  : undefined,
            };
          }
        }
      }

      sessionHydratedRef.current = true;
      void reloadWorkspaceData();
    });
  }, [reloadWorkspaceData]);

  useEffect(() => {
    const syncTheme = () => setResolvedTheme(getActiveResolvedTheme());
    queueMicrotask(syncTheme);
    const onQuotaUpdated = () => {
      void refreshQuota();
    };
    window.addEventListener("smartsari:appearance-changed", syncTheme);
    window.addEventListener("smartsari:quota-updated", onQuotaUpdated);
    return () => {
      window.removeEventListener("smartsari:appearance-changed", syncTheme);
      window.removeEventListener("smartsari:quota-updated", onQuotaUpdated);
      if (uploadedBlobUrlRef.current) {
        URL.revokeObjectURL(uploadedBlobUrlRef.current);
      }
    };
  }, [refreshQuota]);

  const handleToggleQuickTheme = useCallback(() => {
    const current = getStoredAppearance();
    const nextTheme = resolvedTheme === "light" ? "dark" : "light";
    saveAppearance({ ...current, theme: nextTheme });
    setResolvedTheme(nextTheme);
  }, [resolvedTheme]);

  useEffect(() => {
    if (!sessionHydratedRef.current) return;

    const persistableReaderState = readerState?.paper.paperKey.startsWith(
      "upload:"
    )
      ? null
      : readerState;

    setUiSession({
      activeTab,
      sidebarOpen: false,
      selectedProjectId,
      query,
      selectedSources,
      tierPreset,
      pdfOnly,
      yearFrom,
      sort,
      activeSearchCacheKey,
      activeBriefCacheKey,
      activeMatrixKey,
      selectedPapersMap,
      readerState: persistableReaderState,
      networkState,
    });

    const isHomeLanding =
      activeTab === "search" &&
      !searchResult &&
      !readerState &&
      !networkState &&
      !matrixResult;

    if (isHomeLanding) {
      if (window.location.search) {
        window.history.replaceState(null, "", "/");
      }
      return;
    }

    const params = new URLSearchParams();
    if (activeTab !== "search") params.set("tab", activeTab);
    if (activeTab === "bookmarks" && selectedProjectId) {
      params.set("project", selectedProjectId);
    }
    if (activeTab === "search" && (searchResult?.query || query.trim())) {
      params.set("q", (searchResult?.query || query).trim());
    }
    if (tierPreset !== "all") params.set("tier", tierPreset);
    if (pdfOnly) params.set("pdf", "1");
    if (yearFrom) params.set("year", yearFrom);
    if (sort !== "relevance") params.set("sort", sort);
    if (contentType === "book") params.set("type", "book");
    if (
      contentType === "journal" &&
      selectedSources.length > 0 &&
      selectedSources.length < ALL_SOURCES.length
    ) {
      params.set("src", selectedSources.join(","));
    }
    if (readerState) params.set("view", "pdf");
    else if (networkState) params.set("view", "network");
    else if (matrixResult) params.set("view", "matrix");

    const qs = params.toString();
    const nextUrl = qs ? `/?${qs}` : "/";
    const currentUrl = window.location.pathname + window.location.search;
    if (currentUrl !== nextUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [
    activeTab,
    selectedProjectId,
    query,
    selectedSources,
    contentType,
    tierPreset,
    pdfOnly,
    yearFrom,
    sort,
    activeSearchCacheKey,
    activeBriefCacheKey,
    activeMatrixKey,
    selectedPapersMap,
    readerState,
    networkState,
    searchResult,
    matrixResult,
  ]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "Escape") {
        if (e.defaultPrevented) return;
        setShowFilterMenu(false);
        setShowExportMenu(false);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setActiveTab("search");
        setTimeout(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        }, 10);
      } else if (e.key === "/" && !inEditable && !readerState) {
        e.preventDefault();
        setActiveTab("search");
        setTimeout(() => {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        }, 10);
      } else if (e.key === "?" && !inEditable && !readerState) {
        e.preventDefault();
        setShowShortcutsModal((v) => !v);
      } else if (
        ["1", "2", "3", "4", "5"].includes(e.key) &&
        !inEditable &&
        !readerState &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        // Pintasan angka mengikuti urutan item di sidebar desktop
        e.preventDefault();
        if (e.key === "1") {
          resetToHome();
        } else if (e.key === "2") {
          setActiveTab("bookmarks");
        } else if (e.key === "3") {
          setActiveTab("conversions");
        } else if (e.key === "4") {
          setActiveTab("history");
        } else {
          openGuide("");
        }
      }
    };

    let scrollTimer: ReturnType<typeof setTimeout> | null = null;
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 450);
      if (!readerState && !networkState && !matrixResult) {
        if (scrollTimer) clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => {
          patchUiSessionScroll(window.scrollY);
        }, 250);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll);
      if (scrollTimer) clearTimeout(scrollTimer);
    };
  }, [readerState, networkState, matrixResult, resetToHome, openGuide]);

  useEffect(() => {
    queueMicrotask(() => setHistoryRefTime(Date.now()));
  }, [history.length]);

  const filteredHistory = useMemo(() => {
    const q = historyFilter.trim().toLowerCase();
    if (!q) return history;
    return history.filter((item) => item.query.toLowerCase().includes(q));
  }, [history, historyFilter]);

  const groupedHistory = useMemo(() => {
    if (filteredHistory.length === 0) return [];
    if (!historyRefTime) {
      return [{ id: "all", label: "Riwayat Pencarian", items: filteredHistory }];
    }
    const dayMs = 24 * 60 * 60 * 1000;
    const weekMs = 7 * dayMs;
    const today: SearchHistoryRecord[] = [];
    const week: SearchHistoryRecord[] = [];
    const older: SearchHistoryRecord[] = [];
    for (const item of filteredHistory) {
      const ts = new Date(item.createdAt).getTime();
      const age = Number.isFinite(ts) ? Math.max(0, historyRefTime - ts) : weekMs + 1;
      if (age < dayMs) today.push(item);
      else if (age < weekMs) week.push(item);
      else older.push(item);
    }
    return [
      { id: "today", label: "Hari ini", items: today },
      { id: "week", label: "Minggu ini", items: week },
      { id: "older", label: "Sebelumnya", items: older },
    ].filter((g) => g.items.length > 0);
  }, [filteredHistory, historyRefTime]);

  // Saran autocomplete: gabungan riwayat + contoh kurasi, dedupe case-insensitive
  const searchSuggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const pool: Array<{ query: string; from: "history" | "starter" }> = [];
    const seen = new Set<string>();
    for (const h of history) {
      const hq = h.query.trim();
      const key = hq.toLowerCase();
      if (key !== q && (key.includes(q) || q.includes(key)) && !seen.has(key)) {
        seen.add(key);
        pool.push({ query: hq, from: "history" });
      }
    }
    const starters =
      contentType === "book" ? BOOK_STARTER_SUGGESTIONS : STARTER_SUGGESTIONS;
    for (const s of starters) {
      const key = s.query.toLowerCase();
      if (
        key !== q &&
        (key.includes(q) || s.label.toLowerCase().includes(q)) &&
        !seen.has(key)
      ) {
        seen.add(key);
        pool.push({ query: s.query, from: "starter" });
      }
    }
    return pool.slice(0, 6);
  }, [query, history, contentType]);

  const filteredBookmarks = useMemo(() => {
    const q = bookmarksFilter.trim().toLowerCase();
    return bookmarks.filter((b) => {
      if (selectedProjectId && b.projectId !== selectedProjectId) {
        return false;
      }
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        (b.venue || "").toLowerCase().includes(q) ||
        (b.note || "").toLowerCase().includes(q) ||
        b.authors.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [bookmarks, bookmarksFilter, selectedProjectId]);

  const filteredConversions = useMemo(() => {
    const q = conversionsFilter.trim().toLowerCase();
    if (!q) return conversions;
    return conversions.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversions, conversionsFilter]);

  const bookmarkedMap = useMemo(() => {
    const map = new Map<string, BookmarkRecord>();
    for (const b of bookmarks) {
      map.set(b.paperKey, b);
    }
    return map;
  }, [bookmarks]);

  const runSearch = useCallback(
    async (
      overrideQuery?: string,
      overridePdfOnly?: boolean,
      overrideTierPreset?: TierPresetId,
      pageNum = 1,
      append = false,
      forceOnline = false,
      overrideSort?: SortOption,
      overrideYearFrom?: string,
      overrideSources?: SearchSource[],
      overrideContentType?: SearchContentType
    ) => {
      const q = (overrideQuery ?? query).trim();
      if (q.length < 2) {
        setSearchError("Masukkan kata kunci minimal 2 karakter.");
        return;
      }
      if (overrideQuery !== undefined) {
        setQuery(overrideQuery);
      }

      const effectivePdfOnly = overridePdfOnly ?? pdfOnly;
      const effectivePresetId = overrideTierPreset ?? tierPreset;
      const effectiveSort = overrideSort ?? sort;
      const effectiveYearFrom = overrideYearFrom ?? yearFrom;
      const effectiveSources = overrideSources ?? selectedSources;
      const effectiveContentType = overrideContentType ?? contentType;
      const preset =
        TIER_PRESETS.find((p) => p.id === effectivePresetId) ?? TIER_PRESETS[0];

      const searchCacheKey = JSON.stringify({
        v: 6,
        type: effectiveContentType,
        q: q.toLowerCase().replace(/\s+/g, " "),
        sources: [...effectiveSources].sort(),
        preset: effectivePresetId,
        pdfOnly: effectivePdfOnly,
        yearFrom: effectiveYearFrom,
        sort: effectiveSort,
      });
      const briefCacheKey = `${q.toLowerCase().replace(/\s+/g, " ")}::${effectivePresetId}`;

      setActiveTab("search");
      setShowFilterMenu(false);
      setSearchError(null);
      setNotice(null);
      setActiveSearchCacheKey(searchCacheKey);
      setActiveBriefCacheKey(briefCacheKey);

      let servedFromCache = false;
      let cachedEntry: { data: SearchResponse; savedAt: number } | null = null;

      if (pageNum === 1 && !append) {
        cachedEntry = getCachedSearch(searchCacheKey);
        if (cachedEntry) {
          servedFromCache = true;
          setSearchResult(cachedEntry.data);
          setSearchBrief(getCachedBrief(briefCacheKey));
          const ageMinutes = (Date.now() - cachedEntry.savedAt) / 60000;
          if (!forceOnline && ageMinutes < 10) {
            setSearchSyncBadge(null);
            return;
          }
          setSearchSyncBadge("Memperbarui hasil…");
        } else {
          setSearching(true);
          setSearchSyncBadge(null);
        }
      } else if (append) {
        setLoadingMore(true);
      } else {
        setSearching(true);
      }

      try {
        searchAbortRef.current?.abort();
        const controller = new AbortController();
        searchAbortRef.current = controller;

        const params = new URLSearchParams();
        params.set("q", q);
        if (effectiveContentType === "book") {
          params.set("type", "book");
        }
        if (
          effectiveContentType === "journal" &&
          effectiveSources.length > 0 &&
          effectiveSources.length < ALL_SOURCES.length
        ) {
          params.set("sources", effectiveSources.join(","));
        }
        if (effectiveContentType === "journal" && effectivePresetId !== "all") {
          params.set("tiers", preset.tiers.join(","));
        }
        if (effectivePdfOnly) params.set("pdfOnly", "true");
        if (effectiveYearFrom) params.set("yearFrom", effectiveYearFrom);
        params.set("sort", effectiveSort);
        params.set("page", String(pageNum));

        const res = await fetch(`/api/search?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = (await res.json()) as SearchResponse & { error?: string };

        if (!res.ok) {
          if (!servedFromCache) {
            setSearchError(data.error || "Pencarian gagal dijalankan.");
          } else {
            setSearchSyncBadge("Menampilkan data tersimpan");
          }
          return;
        }

        if (append) {
          setSearchResult((prev) => {
            if (!prev) return data;
            const seen = new Set(prev.papers.map((p) => p.paperKey));
            const extra = data.papers.filter((p) => !seen.has(p.paperKey));
            const merged = [...prev.papers, ...extra];
            const updated: SearchResponse = {
              ...data,
              total: merged.length,
              papers: merged,
            };
            setCachedSearch(searchCacheKey, updated);
            return updated;
          });
        } else if (servedFromCache && cachedEntry) {
          // Incremental delta merge: keep cached papers intact and prepend/append only new ones
          const existingKeys = new Set(
            cachedEntry.data.papers.map((p) => p.paperKey)
          );
          const newPapers = data.papers.filter(
            (p) => !existingKeys.has(p.paperKey)
          );
          if (newPapers.length > 0) {
            const merged = [...newPapers, ...cachedEntry.data.papers];
            const updated: SearchResponse = {
              ...data,
              total: merged.length,
              papers: merged,
            };
            setSearchResult(updated);
            setCachedSearch(searchCacheKey, updated);
            setSearchSyncBadge(`+${newPapers.length} artikel baru`);
          } else {
            setCachedSearch(searchCacheKey, cachedEntry.data);
            setSearchSyncBadge(null);
          }
        } else {
          setSearchResult(data);
          setSearchBrief(getCachedBrief(briefCacheKey));
          setCachedSearch(searchCacheKey, data);
          setSearchSyncBadge(null);
          void fetch("/api/history")
            .then(async (hRes) => {
              if (!hRes.ok) return;
              const hJson = (await hRes.json()) as {
                history?: SearchHistoryRecord[];
              };
              setHistory(hJson.history ?? []);
            })
            .catch(() => {});
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (!servedFromCache) {
          setSearchError("Tidak dapat terhubung ke server pencarian.");
        } else {
          setSearchSyncBadge("Menampilkan data tersimpan");
        }
      } finally {
        setSearching(false);
        setLoadingMore(false);
      }
    },
    [query, contentType, selectedSources, pdfOnly, tierPreset, yearFrom, sort]
  );

  const closeSuggestions = useCallback(() => {
    setSuggestOpen(false);
    setSuggestIndex(-1);
  }, []);

  const pickSuggestion = useCallback(
    (s: string) => {
      closeSuggestions();
      void runSearch(s);
    },
    [closeSuggestions, runSearch]
  );

  const handleSuggestKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (searchSuggestions.length === 0) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        if (!suggestOpen) {
          setSuggestOpen(true);
          setSuggestIndex(0);
        } else {
          setSuggestIndex((i) => (i + 1) % searchSuggestions.length);
        }
      } else if (e.key === "ArrowUp" && suggestOpen) {
        e.preventDefault();
        setSuggestIndex((i) =>
          i <= 0 ? searchSuggestions.length - 1 : i - 1,
        );
      } else if (e.key === "Enter" && suggestOpen && suggestIndex >= 0) {
        e.preventDefault();
        pickSuggestion(searchSuggestions[suggestIndex].query);
      } else if (e.key === "Escape" && suggestOpen) {
        e.stopPropagation();
        closeSuggestions();
      }
    },
    [searchSuggestions, suggestOpen, suggestIndex, pickSuggestion, closeSuggestions]
  );

  const renderSuggestList = (listId: string) =>
    suggestOpen && searchSuggestions.length > 0 ? (
      <ul
        id={listId}
        role="listbox"
        aria-label="Saran pencarian"
        className="shadow-floating absolute left-0 right-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-line-strong bg-surface p-1.5"
      >
        {searchSuggestions.map((s, i) => (
          <li
            key={`${s.from}-${s.query}`}
            role="option"
            id={`${listId}-opt-${i}`}
            aria-selected={i === suggestIndex}
          >
            <button
              type="button"
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pickSuggestion(s.query)}
              onMouseEnter={() => setSuggestIndex(i)}
              className={`flex min-h-[40px] w-full items-center gap-2 rounded-lg px-2.5 text-left text-[13.5px] transition-colors ${
                i === suggestIndex
                  ? "bg-elevated text-heading"
                  : "text-ink-secondary"
              }`}
            >
              {s.from === "history" ? (
                <History aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
              ) : (
                <Search aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
              )}
              <span className="min-w-0 flex-1 truncate">{s.query}</span>
              <span className="shrink-0 text-[11px] text-ink-muted">
                {s.from === "history" ? "Riwayat" : "Saran"}
              </span>
            </button>
          </li>
        ))}
      </ul>
    ) : null;


  useEffect(() => {
    const pending = pendingRestoreSearchRef.current;
    if (!pending) return;
    pendingRestoreSearchRef.current = null;
    void runSearch(
      pending.query,
      pending.pdfOnly,
      pending.tierPreset,
      1,
      false,
      false,
      undefined,
      undefined,
      pending.sources,
      pending.contentType
    );
  }, [runSearch]);

  const handleGenerateBrief = async () => {
    if (!searchResult || searchResult.papers.length === 0 || loadingBrief) {
      return;
    }
    const briefCacheKey = `${searchResult.query.toLowerCase().replace(/\s+/g, " ")}::${tierPreset}`;
    setActiveBriefCacheKey(briefCacheKey);
    const cached = getCachedBrief(briefCacheKey);
    if (cached) {
      setSearchBrief(cached);
      return;
    }

    setLoadingBrief(true);
    setNotice(null);
    try {
      const res = await fetch("/api/ai/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: searchResult.query,
          papers: searchResult.papers.slice(0, 8).map((p) => ({
            title: p.title,
            authors: p.authors,
            year: p.year,
            venue: p.venue,
            tierLabel: p.journalMetrics?.tierLabel ?? null,
            abstract: p.abstract,
            citations: p.citations,
          })),
        }),
      });
      const data = (await res.json()) as {
        brief?: SearchResearchBrief;
        error?: string;
        requireLogin?: boolean;
      };
      if (!res.ok || !data.brief) {
        setNotice({
          type: "error",
          message: data.error || "Gagal menyusun ringkasan hasil.",
        });
        if (data.requireLogin) setShowAuthModal(true);
        return;
      }
      setSearchBrief(data.brief);
      setCachedBrief(briefCacheKey, data.brief);
    } catch {
      setNotice({
        type: "error",
        message: "Gangguan koneksi saat menyusun ringkasan.",
      });
    } finally {
      setLoadingBrief(false);
      notifyQuotaUpdated();
    }
  };

  const selectedMatrixList = useMemo(
    () => Object.values(selectedPapersMap),
    [selectedPapersMap]
  );

  const handleToggleSelectMatrix = (paper: JournalPaper) => {
    setSelectedPapersMap((prev) => {
      if (prev[paper.paperKey]) {
        const next = { ...prev };
        delete next[paper.paperKey];
        return next;
      }
      if (Object.keys(prev).length >= 5) {
        setNotice({
          type: "info",
          message: "Maksimal 5 jurnal yang dapat dibandingkan sekaligus.",
        });
        return prev;
      }
      return { ...prev, [paper.paperKey]: paper };
    });
  };

  const handleBuildMatrix = async (papersToAnalyze?: JournalPaper[]) => {
    const list = papersToAnalyze ?? selectedMatrixList;
    if (list.length < 2) {
      setNotice({
        type: "info",
        message: "Pilih minimal 2 artikel untuk membuat Tabel Perbandingan.",
      });
      return;
    }

    const matrixKey = list
      .slice(0, 5)
      .map((p) => p.paperKey)
      .sort()
      .join("|");
    setActiveMatrixKey(matrixKey);
    const cached = getCachedMatrix(matrixKey);
    if (cached) {
      setMatrixResult(cached);
      return;
    }

    setBuildingMatrix(true);
    setNotice(null);
    try {
      const res = await fetch("/api/ai/matrix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          papers: list.slice(0, 5).map((p) => ({
            title: p.title,
            authors: p.authors,
            year: p.year,
            venue: p.venue,
            tierLabel: p.journalMetrics?.tierLabel ?? null,
            abstract: p.abstract,
          })),
        }),
      });
      const data = (await res.json()) as {
        matrix?: LiteratureMatrixResult;
        error?: string;
        requireLogin?: boolean;
      };
      if (!res.ok || !data.matrix) {
        setNotice({
          type: "error",
          message: data.error || "Gagal menyusun tabel perbandingan.",
        });
        if (data.requireLogin) setShowAuthModal(true);
        return;
      }
      setMatrixResult(data.matrix);
      setCachedMatrix(matrixKey, data.matrix);
    } catch {
      setNotice({
        type: "error",
        message: "Gangguan koneksi saat menyusun Tabel Perbandingan.",
      });
    } finally {
      setBuildingMatrix(false);
      notifyQuotaUpdated();
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newProjectName.trim();
    if (!name || creatingProject) return;
    setCreatingProject(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (res.ok) {
        const data = (await res.json()) as { project: ResearchProjectRecord };
        setProjects((prev) => [data.project, ...prev]);
        setNewProjectName("");
        setShowNewProjectInput(false);
        setSelectedProjectId(data.project.id);
        setActiveTab("bookmarks");
      }
    } finally {
      setCreatingProject(false);
    }
  };

  const handleDeleteProject = async (id: string) => {
    const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
    if (res.ok) {
      setProjects((prev) => prev.filter((p) => p.id !== id));
      if (selectedProjectId === id) setSelectedProjectId(null);
      setBookmarks((prev) =>
        prev.map((b) => (b.projectId === id ? { ...b, projectId: null } : b))
      );
    }
  };

  const handleUpdateBookmarkMeta = async (
    bookmarkId: string,
    patch: { projectId?: string | null; note?: string | null }
  ) => {
    const res = await fetch(`/api/bookmarks/${bookmarkId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = (await res.json()) as { bookmark: BookmarkRecord };
      setBookmarks((prev) =>
        prev.map((b) => (b.id === bookmarkId ? data.bookmark : b))
      );
      setNotice({ type: "success", message: "Perubahan jurnal tersimpan." });
      const pRes = await fetch("/api/projects");
      if (pRes.ok) {
        const pJson = (await pRes.json()) as {
          projects?: ResearchProjectRecord[];
        };
        setProjects(pJson.projects ?? []);
      }
    }
  };

  const handleBulkExport = async (kind: "bib" | "ris" | "docx") => {
    if (filteredBookmarks.length === 0) return;
    const papers: JournalPaper[] = filteredBookmarks.map((b) => ({
      paperKey: b.paperKey,
      title: b.title,
      authors: b.authors,
      year: b.year,
      venue: b.venue,
      source: b.source as SearchSource,
      abstract: b.abstract,
      pdfUrl: b.pdfUrl,
      landingUrl: b.landingUrl,
      doi: b.doi,
      citations: b.citations,
      openAccess: Boolean(b.pdfUrl),
    }));

    if (kind === "bib") {
      const content = exportCitationsBib(papers);
      triggerBlobDownload(
        new Blob([content], { type: "application/x-bibtex;charset=utf-8" }),
        "daftar-pustaka-smartsari.bib"
      );
      return;
    }

    if (kind === "ris") {
      const content = exportCitationsRis(papers);
      triggerBlobDownload(
        new Blob([content], {
          type: "application/x-research-info-systems;charset=utf-8",
        }),
        "daftar-pustaka-smartsari.ris"
      );
      return;
    }

    setExportingBibDocx(true);
    try {
      const activeProject = projects.find((p) => p.id === selectedProjectId);
      const res = await fetch("/api/bookmarks/export-docx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: activeProject
            ? `Daftar Pustaka - ${activeProject.name}`
            : "Daftar Pustaka SmartSari",
          format: "apa",
          items: filteredBookmarks.map((b, i) => ({
            citation: formatCitation(papers[i], "apa"),
            note: b.note ?? null,
          })),
        }),
      });
      if (res.ok) {
        const blob = await res.blob();
        triggerBlobDownload(blob, "daftar-pustaka-smartsari.docx");
      }
    } finally {
      setExportingBibDocx(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    clearAllLocalCache();
    setAuthUser(null);
    setSelectedProjectId(null);
    setBookmarks([]);
    setProjects([]);
    setHistory([]);
    setConversions([]);
    setSearchResult(null);
    setSearchBrief(null);
    setMatrixResult(null);
    setReaderState(null);
    setNetworkState(null);
    setSelectedPapersMap({});
    setSearchSyncBadge(null);
    await reloadWorkspaceData();
  };

  const groupedResults = useMemo(() => {
    if (!searchResult?.papers) return [];
    const rf = resultFilter.trim().toLowerCase();
    const filtered = rf
      ? searchResult.papers.filter(
          (p) =>
            p.title.toLowerCase().includes(rf) ||
            (p.venue || "").toLowerCase().includes(rf) ||
            (p.abstract || "").toLowerCase().includes(rf) ||
            p.authors.some((a) => a.toLowerCase().includes(rf))
        )
      : searchResult.papers;

    const buckets = new Map<JournalTier, JournalPaper[]>();
    for (const paper of filtered) {
      const tier = paper.journalMetrics?.primaryTier || "Q1";
      const list = buckets.get(tier) ?? [];
      list.push(paper);
      buckets.set(tier, list);
    }
    return TIER_PRIORITY_ORDER.filter((tier) => buckets.has(tier)).map(
      (tier) => ({
        tier,
        meta: RANK_SECTION_META[tier],
        papers: buckets.get(tier)!,
      })
    );
  }, [searchResult, resultFilter]);

  const toggleSource = (source: SearchSource) => {
    const next = selectedSources.includes(source)
      ? selectedSources.length > 1
        ? selectedSources.filter((s) => s !== source)
        : selectedSources
      : [...selectedSources, source];
    if (next === selectedSources) return;
    setSelectedSources(next);
    if (searchResult && activeTab === "search") {
      void runSearch(
        searchResult.query,
        undefined,
        undefined,
        1,
        false,
        false,
        undefined,
        undefined,
        next
      );
    }
  };

  const handleCreateProjectQuick = async (
    name: string
  ): Promise<ResearchProjectRecord | null> => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { project: ResearchProjectRecord };
      setProjects((prev) => [data.project, ...prev]);
      return data.project;
    } catch {
      return null;
    }
  };

  const handleToggleBookmark = async (
    paper: JournalPaper,
    options?: { projectId?: string | null; forceSave?: boolean }
  ) => {
    const existing = bookmarkedMap.get(paper.paperKey);
    if (existing) {
      if (options?.forceSave) {
        await handleUpdateBookmarkMeta(existing.id, {
          projectId: options.projectId ?? null,
        });
        return;
      }
      const res = await fetch(`/api/bookmarks/${existing.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
        setNotice({
          type: "info",
          message: "Jurnal dihapus dari daftar Tersimpan.",
        });
        if (existing.projectId) {
          const pRes = await fetch("/api/projects");
          if (pRes.ok) {
            const pJson = (await pRes.json()) as {
              projects?: ResearchProjectRecord[];
            };
            setProjects(pJson.projects ?? []);
          }
        }
      }
      return;
    }

    const targetProjectId = options?.projectId ?? null;
    const res = await fetch("/api/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...paper,
        projectId: targetProjectId,
        tierLabel: paper.journalMetrics?.tierLabel ?? null,
      }),
    });

    if (res.ok) {
      const data = (await res.json()) as { bookmark: BookmarkRecord };
      setBookmarks((prev) => [data.bookmark, ...prev]);
      if (targetProjectId) {
        const projectName =
          projects.find((p) => p.id === targetProjectId)?.name || "Proyek Riset";
        setNotice({
          type: "success",
          message: `Jurnal disimpan ke proyek "${projectName}".`,
        });
        const pRes = await fetch("/api/projects");
        if (pRes.ok) {
          const pJson = (await pRes.json()) as {
            projects?: ResearchProjectRecord[];
          };
          setProjects(pJson.projects ?? []);
        }
      } else {
        setNotice({
          type: "success",
          message: "Jurnal disimpan ke daftar Tersimpan Anda.",
        });
      }
    } else {
      setNotice({
        type: "error",
        message: "Gagal menyimpan jurnal.",
      });
    }
  };

  const handleDownloadPdf = async (paper: JournalPaper) => {
    if (!paper.pdfUrl && !paper.localPdfUrl) return;
    setDownloadingPdfKey(paper.paperKey);
    setNotice(null);

    try {
      const cached = await getClientCachedPdf(paper.paperKey);
      if (cached?.blob) {
        const safeName =
          paper.title
            .replace(/[^\w\s-]/g, "")
            .trim()
            .replace(/\s+/g, "-")
            .slice(0, 72) || "jurnal-akademik";
        triggerBlobDownload(cached.blob, `${safeName}.pdf`);
        setNotice({
          type: "success",
          message: `PDF "${paper.title.slice(0, 48)}..." berhasil diunduh dari simpanan perangkat.`,
        });
        return;
      }

      if (!paper.pdfUrl) return;
      const params = new URLSearchParams({
        url: paper.pdfUrl,
        title: paper.title,
      });
      if (paper.doi) params.set("doi", paper.doi);
      const res = await fetch(`/api/pdf/download?${params.toString()}`);

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as {
          error?: string;
          fallbackUrl?: string;
        };
        setNotice({
          type: "error",
          message:
            err.error ||
            "Berkas PDF belum tersedia secara otomatis. Anda dapat membuka tautan sumber langsung.",
          actionUrl: err.fallbackUrl || paper.landingUrl || paper.pdfUrl,
          actionLabel: "Buka di Tab Baru",
        });
        return;
      }

      const blob = await res.blob();
      void saveClientCachedPdf(paper.paperKey, {
        pdfUrl: paper.pdfUrl,
        blob,
        sourceKind: res.headers.get("x-smartsari-source") || "cache",
      });
      const filename = parseFilenameFromHeader(
        res.headers.get("content-disposition"),
        "jurnal.pdf"
      );
      triggerBlobDownload(blob, filename);
      setNotice({
        type: "success",
        message: `PDF "${paper.title.slice(0, 48)}..." berhasil diunduh.`,
      });
    } catch {
      setNotice({
        type: "error",
        message: "Koneksi gagal saat mengunduh PDF.",
        actionUrl: paper.pdfUrl ?? paper.landingUrl ?? undefined,
        actionLabel: "Buka Tautan Asli",
      });
    } finally {
      setDownloadingPdfKey(null);
    }
  };

  const handleConvertWord = async (
    paper: JournalPaper,
    mode: ConversionMode
  ) => {
    setConvertingKey(paper.paperKey);
    setNotice(null);

    try {
      const res = await fetch("/api/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paperKey: paper.paperKey,
          title: paper.title,
          authors: paper.authors,
          year: paper.year,
          venue: paper.venue,
          doi: paper.doi,
          abstract: paper.abstract,
          pdfUrl: paper.pdfUrl,
          customText: paper.customText ?? undefined,
          mode,
        }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as {
          error?: string;
          requireLogin?: boolean;
        };
        setNotice({
          type: "error",
          message:
            err.error || "Gagal mengonversi jurnal ke dokumen Word (.docx).",
        });
        if (err.requireLogin) setShowAuthModal(true);
        return;
      }

      const blob = await res.blob();
      const filename = parseFilenameFromHeader(
        res.headers.get("content-disposition"),
        "jurnal.docx"
      );
      triggerBlobDownload(blob, filename);

      const isCached = res.headers.get("x-cached") === "true";
      setNotice({
        type: "success",
        message: isCached
          ? "Dokumen Word (.docx) diambil dari arsip cache dan siap diunduh."
          : "Dokumen Word (.docx) selesai dibuat.",
      });

      const cRes = await fetch("/api/conversions");
      if (cRes.ok) {
        const cJson = (await cRes.json()) as {
          conversions?: ConversionRecord[];
        };
        setConversions(cJson.conversions ?? []);
      }
    } catch {
      setNotice({
        type: "error",
        message: "Terjadi gangguan jaringan saat mengonversi ke Word.",
      });
    } finally {
      setConvertingKey(null);
      notifyQuotaUpdated();
    }
  };

  const handleUploadPdfFile = async (file: File) => {
    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setNotice({
        type: "error",
        message: "Pilih berkas berformat PDF (.pdf).",
      });
      return;
    }

    if (file.size > 4 * 1024 * 1024) {
      setNotice({
        type: "error",
        message: "Ukuran berkas PDF maksimal 4 MB untuk unggah langsung.",
      });
      return;
    }

    setUploadingPdf(true);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/pdf/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        paperKey?: string;
        title?: string;
        extractedText?: string;
        error?: string;
      };
      if (!res.ok || !data.paperKey || !data.extractedText) {
        setNotice({
          type: "error",
          message: data.error || "Gagal memproses berkas PDF.",
        });
        return;
      }

      if (uploadedBlobUrlRef.current) {
        URL.revokeObjectURL(uploadedBlobUrlRef.current);
      }
      const blobUrl = URL.createObjectURL(file);
      uploadedBlobUrlRef.current = blobUrl;

      setReaderState({
        paper: {
          paperKey: data.paperKey,
          title: data.title || "Dokumen PDF Pribadi",
          authors: ["Dokumen Pribadi"],
          year: new Date().getFullYear(),
          venue: "PDF Unggahan Pribadi",
          source: "openalex",
          abstract: null,
          pdfUrl: null,
          landingUrl: null,
          doi: null,
          citations: null,
          openAccess: true,
          customText: data.extractedText,
          localPdfUrl: blobUrl,
        },
        autoTranslate: false,
      });
    } catch {
      setNotice({
        type: "error",
        message: "Gagal mengunggah PDF. Periksa koneksi internet Anda.",
      });
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleClearHistory = async () => {
    const res = await fetch("/api/history", { method: "DELETE" });
    if (res.ok) {
      setHistory([]);
    }
  };

  const handleDeleteHistoryItem = async (id: string) => {
    const res = await fetch(`/api/history/${id}`, { method: "DELETE" });
    if (res.ok) {
      setHistory((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleDeleteConversion = async (id: string) => {
    const res = await fetch(`/api/conversions/${id}`, { method: "DELETE" });
    if (res.ok) {
      setConversions((prev) => prev.filter((c) => c.id !== id));
    }
  };

  const handleImportReferences = async (file: File) => {
    setImportingRefs(true);
    try {
      const text = await file.text();
      const parsed = parseReferenceFile(file.name, text);
      if (parsed.length === 0) {
        setNotice({
          type: "error",
          message: "Tidak ditemukan referensi valid dalam file .bib atau .ris tersebut.",
        });
        return;
      }

      let importedCount = 0;
      for (const item of parsed) {
        const slug = item.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .slice(0, 60);
        const paperKey = item.doi
          ? `doi:${item.doi.toLowerCase()}`
          : `import:${slug}-${item.year || "nd"}`;
        const res = await fetch("/api/bookmarks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paperKey,
            title: item.title,
            authors: item.authors,
            year: item.year,
            venue: item.venue,
            source: "openalex",
            abstract: item.abstract,
            landingUrl: item.landingUrl,
            doi: item.doi,
            projectId: selectedProjectId,
          }),
        });
        if (res.ok) importedCount += 1;
      }

      await reloadWorkspaceData();
      setNotice({
        type: "success",
        message: `${importedCount} referensi berhasil diimpor ke Tersimpan.`,
      });
    } catch {
      setNotice({
        type: "error",
        message: "Gagal mengimpor file referensi. Pastikan format .bib atau .ris valid.",
      });
    } finally {
      setImportingRefs(false);
    }
  };

  const shortcutsDialogRef = useRef<HTMLDivElement>(null);
  useDialogA11y(
    shortcutsDialogRef,
    () => setShowShortcutsModal(false),
    showShortcutsModal
  );

  const isLanding = activeTab === "search" && !searching && !searchResult;

  const hasCustomResultsFilters =
    Boolean(yearFrom) || selectedSources.length < ALL_SOURCES.length;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:flex-row md:pb-0">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white"
      >
        Lewati ke konten utama
      </a>

      {/* Sidebar navigasi desktop: satu tempat untuk semua tujuan (mobile tetap pakai bottom nav) */}
      <aside className="fixed left-0 top-0 z-40 hidden h-screen w-56 flex-col border-r border-line bg-surface md:flex">
        <div className="flex h-14 shrink-0 items-center border-b border-line px-4">
          <button
            type="button"
            onClick={resetToHome}
            className="flex min-h-[44px] flex-1 items-center gap-2 rounded-lg text-left transition-opacity hover:opacity-85"
          >
            <BrandMark className="h-5.5 w-5.5 text-accent-soft" />
            <span className="text-[17px] font-semibold tracking-[-0.02em] text-heading">
              SmartSari
            </span>
          </button>
        </div>

        <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-3 py-4">
          <p className="px-3 pb-1.5 text-xs font-medium text-ink-muted">Ruang kerja</p>
          {[
            {
              key: "search" as const,
              label: "Pencarian",
              Icon: Search,
              active: activeTab === "search",
              onClick: resetToHome,
            },
            {
              key: "bookmarks" as const,
              label: "Tersimpan",
              Icon: Bookmark,
              active: activeTab === "bookmarks",
              onClick: () => setActiveTab("bookmarks"),
              badge: bookmarks.length,
            },
            {
              key: "conversions" as const,
              label: "File Word",
              Icon: FileText,
              active: activeTab === "conversions",
              onClick: () => setActiveTab("conversions"),
              badge: conversions.length,
            },
            {
              key: "history" as const,
              label: "Riwayat",
              Icon: History,
              active: activeTab === "history",
              onClick: () => setActiveTab("history"),
            },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              aria-current={item.active ? "page" : undefined}
              onClick={item.onClick}
              className={`mb-0.5 flex min-h-[44px] w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-3 text-[14px] transition-colors ${
                item.active
                  ? "bg-accent/12 font-semibold text-heading"
                  : "font-medium text-ink-secondary hover:bg-elevated hover:text-heading"
              }`}
            >
              <item.Icon
                aria-hidden="true"
                className={`h-4 w-4 shrink-0 ${item.active ? "text-accent-soft" : "text-ink-muted"}`}
              />
              <span>{item.label}</span>
              {item.badge ? (
                <span className="ml-auto rounded-full border border-line bg-canvas px-1.5 py-0.5 text-[11px] tabular-nums text-ink-secondary">
                  {item.badge}
                </span>
              ) : null}
            </button>
          ))}

          <p className="px-3 pb-1.5 pt-5 text-xs font-medium text-ink-muted">Panduan</p>
          <button
            type="button"
            aria-current={activeTab === "guide" ? "page" : undefined}
            onClick={() => openGuide("")}
            className={`flex min-h-[44px] w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-3 text-[14px] transition-colors ${
              activeTab === "guide"
                ? "bg-accent/12 font-semibold text-heading"
                : "font-medium text-ink-secondary hover:bg-elevated hover:text-heading"
            }`}
          >
            <HelpCircle
              aria-hidden="true"
              className={`h-4 w-4 shrink-0 ${activeTab === "guide" ? "text-accent-soft" : "text-ink-muted"}`}
            />
            <span>Panduan &amp; Istilah</span>
          </button>
        </nav>

        <div className="shrink-0 border-t border-line px-3 py-3">
          <button
            type="button"
            disabled={uploadingPdf}
            onClick={() => pdfUploadInputRef.current?.click()}
            title="Unggah PDF pribadi untuk baca, terjemahan ID, tanya isi artikel, dan ekspor Word"
            className="btn-tactile flex min-h-[40px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 text-[13px] font-medium text-ink-strong hover:bg-elevated disabled:opacity-60"
          >
            {uploadingPdf ? (
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-accent-soft" />
            ) : (
              <Upload aria-hidden="true" className="h-3.5 w-3.5 text-ink-secondary" />
            )}
            <span>Upload PDF</span>
          </button>

          {authUser ? (
            <div className="mt-2 flex items-center overflow-hidden rounded-lg border border-line-strong bg-surface">
              <button
                type="button"
                onClick={() => setSettingsTab("account")}
                className="flex min-h-[40px] min-w-0 flex-1 items-center gap-1.5 px-3 text-[13px] font-medium text-heading hover:bg-elevated"
              >
                <User aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-accent-soft" />
                <span className="truncate">{authUser.name}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                aria-label="Keluar dari akun"
                title="Keluar"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center border-l border-line text-ink-secondary hover:bg-elevated hover:text-danger"
              >
                <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              className="btn-tactile mt-2 flex min-h-[40px] w-full items-center justify-center whitespace-nowrap rounded-lg bg-accent px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover"
            >
              <span>Masuk</span>
            </button>
          )}

          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleToggleQuickTheme}
              aria-label={
                resolvedTheme === "light"
                  ? "Beralih ke tema gelap"
                  : "Beralih ke tema terang"
              }
              title={
                resolvedTheme === "light" ? "Tema Terang (klik untuk Gelap)" : "Tema Gelap (klik untuk Terang)"
              }
              className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-ink-secondary transition-colors hover:bg-elevated hover:text-heading"
            >
              {resolvedTheme === "light" ? (
                <Moon aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
              ) : (
                <Sun aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
              )}
              <span>Tema</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsTab("general")}
              aria-label="Pengaturan"
              title="Pengaturan"
              className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-ink-secondary transition-colors hover:bg-elevated hover:text-heading"
            >
              <Settings aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
              <span>Pengaturan</span>
            </button>
          </div>
        </div>
        <PwaRegistrar />
      </aside>
      <div
        className={`flex min-w-0 flex-1 flex-col md:ml-56 ${
          isLanding ? "workspace-hero-stage" : ""
        }`}
      >
        <input
          ref={pdfUploadInputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void handleUploadPdfFile(file);
          }}
        />
        <input
          ref={refImportInputRef}
          type="file"
          accept=".bib,.ris,.txt"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void handleImportReferences(file);
          }}
        />

        {/* Mobile App Top Bar */}
        <MobileTopBar
          activeTab={activeTab}
          isLanding={isLanding}
          query={query}
          onQueryChange={setQuery}
          onSubmitSearch={() => void runSearch()}
          onResetHome={resetToHome}
          activeFilterCount={
            (tierPreset !== "all" ? 1 : 0) +
            (pdfOnly ? 1 : 0) +
            (yearFrom ? 1 : 0) +
            (selectedSources.length < ALL_SOURCES.length ? 1 : 0) +
            (sort !== "relevance" ? 1 : 0)
          }
          onOpenFilterSheet={() => setShowMobileFilterSheet(true)}
          uploadingPdf={uploadingPdf}
          onTriggerUploadPdf={() => pdfUploadInputRef.current?.click()}
          authUser={authUser}
          onOpenAccount={() => setSettingsTab("account")}
          onOpenAuth={() => setShowAuthModal(true)}
          onOpenGuide={() => openGuide("")}
          bookmarksCount={bookmarks.length}
          conversionsCount={conversions.length}
          historyCount={history.length}
        />

        {/* Desktop Sticky Search Header When Showing Results */}
        {activeTab === "search" && !isLanding && (
          <div className="sticky top-0 z-20 hidden border-b border-line bg-surface px-4 py-2.5 sm:px-6 lg:px-8 md:block">
            <div className="relative mx-auto flex w-full max-w-[1680px] items-center gap-3">
              <div
                role="group"
                aria-label="Pilih jenis bacaan"
                className="inline-flex h-10 shrink-0 items-center rounded-lg border border-line-strong bg-canvas p-0.5 text-xs"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (contentType === "journal") return;
                    setContentType("journal");
                    const activeQ = (query || searchResult?.query || "").trim();
                    if (activeQ.length >= 2) {
                      void runSearch(activeQ, undefined, undefined, 1, false, false, undefined, undefined, undefined, "journal");
                    }
                  }}
                  className={`inline-flex h-full items-center gap-1.5 rounded-md px-3 font-semibold transition-colors ${
                    contentType === "journal"
                      ? "bg-accent text-white"
                      : "text-ink-secondary hover:text-heading"
                  }`}
                >
                  <FileText aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Jurnal</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (contentType === "book") return;
                    setContentType("book");
                    const activeQ = (query || searchResult?.query || "").trim();
                    if (activeQ.length >= 2) {
                      void runSearch(activeQ, undefined, undefined, 1, false, false, undefined, undefined, undefined, "book");
                    }
                  }}
                  className={`inline-flex h-full items-center gap-1.5 rounded-md px-3 font-semibold transition-colors ${
                    contentType === "book"
                      ? "bg-accent text-white"
                      : "text-ink-secondary hover:text-heading"
                  }`}
                >
                  <BookOpen aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Buku</span>
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  closeSuggestions();
                  void runSearch();
                }}
                className="relative flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-line-strong bg-canvas px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15"
              >
                <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-muted" />
                <input
                  ref={searchInputRef}
                  type="search"
                  role="combobox"
                  aria-expanded={suggestOpen && searchSuggestions.length > 0}
                  aria-controls="sm-suggest-sticky"
                  aria-autocomplete="list"
                  aria-activedescendant={
                    suggestOpen && suggestIndex >= 0
                      ? `sm-suggest-sticky-opt-${suggestIndex}`
                      : undefined
                  }
                  aria-label={
                    contentType === "book"
                      ? "Cari buku, novel, atau penulis"
                      : "Cari artikel ilmiah, topik, atau DOI"
                  }
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSuggestOpen(true);
                    setSuggestIndex(-1);
                  }}
                  onKeyDown={handleSuggestKeyDown}
                  onBlur={closeSuggestions}
                  placeholder={
                    contentType === "book"
                      ? "Cari judul buku, novel, atau nama penulis..."
                      : "Cari topik, judul artikel, atau nama penulis..."
                  }
                  className="input-bare min-w-0 flex-1 bg-transparent text-sm text-heading placeholder:text-ink-muted"
                />
                {query.trim().length > 0 && (
                  <button
                    type="button"
                    aria-label="Bersihkan kata kunci"
                    onClick={() => {
                      setQuery("");
                      searchInputRef.current?.focus();
                    }}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-elevated hover:text-heading"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="submit"
                  disabled={searching}
                  aria-label="Cari jurnal"
                  className="btn-tactile inline-flex h-7.5 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                >
                  {searching ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <span>Cari</span>
                  )}
                </button>
                {renderSuggestList("sm-suggest-sticky")}
              </form>

              <button
                type="button"
                aria-label="Filter indeks dan tahun"
                onClick={() => setShowFilterMenu((v) => !v)}
                className={`btn-tactile inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors lg:hidden ${
                  showFilterMenu || hasCustomResultsFilters
                    ? "border-accent bg-accent/10 text-accent-soft"
                    : "border-line-strong bg-canvas text-ink-secondary hover:text-heading"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Filter</span>
              </button>

              <div className="flex h-10 shrink-0 items-center rounded-lg border border-line-strong bg-canvas px-2.5 focus-within:border-accent-soft focus-within:ring-2 focus-within:ring-accent-soft/45">
                <label
                  htmlFor="desktop-sort-select"
                  className="mr-1.5 text-xs text-ink-muted"
                >
                  Urut:
                </label>
                <select
                  id="desktop-sort-select"
                  aria-label="Urutkan hasil"
                  value={sort}
                  onChange={(e) => {
                    const nextSort = e.target.value as SortOption;
                    setSort(nextSort);
                    if (searchResult && activeTab === "search") {
                      void runSearch(
                        searchResult.query,
                        undefined,
                        undefined,
                        1,
                        false,
                        false,
                        nextSort
                      );
                    }
                  }}
                  className="cursor-pointer whitespace-nowrap bg-transparent text-xs font-medium text-ink-strong hover:text-heading focus:outline-none"
                >
                  <option value="relevance" className="bg-surface text-ink">
                    Paling Cocok
                  </option>
                  <option value="impact" className="bg-surface text-ink">
                    Paling Berpengaruh (IF)
                  </option>
                  <option value="newest" className="bg-surface text-ink">
                    Paling Baru
                  </option>
                  <option value="citations" className="bg-surface text-ink">
                    Banyak Dikutip
                  </option>
                </select>
              </div>

              {showFilterMenu && (
                <div className="animate-panel-open motion-reduce:animate-none absolute right-0 top-full z-30 mt-2 w-80 rounded-xl border border-line-strong bg-surface p-4 shadow-floating lg:hidden">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-semibold text-heading">
                      Filter Kualitas &amp; Tahun
                    </span>
                    <button
                      type="button"
                      aria-label="Tutup filter"
                      onClick={() => setShowFilterMenu(false)}
                      className="rounded-lg p-1 text-ink-muted hover:bg-elevated hover:text-heading"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="space-y-3 text-xs">
                    <div>
                      <span className="mb-1.5 block text-[11px] text-ink-secondary">
                        Kualitas Jurnal
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {TIER_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              setTierPreset(preset.id);
                              if (searchResult) {
                                void runSearch(searchResult.query, undefined, preset.id, 1, false);
                              }
                            }}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                              tierPreset === preset.id
                                ? "border-accent bg-accent/12 text-accent-soft"
                                : "border-line-strong bg-elevated text-ink-secondary hover:text-heading"
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="mb-1.5 block text-[11px] text-ink-secondary">
                        Sumber Pencarian
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {ALL_SOURCES.map((src) => {
                          const active = selectedSources.includes(src.id);
                          return (
                            <button
                              key={src.id}
                              type="button"
                              onClick={() => toggleSource(src.id)}
                              className={`rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                                active
                                  ? "border-accent bg-accent/12 text-accent-soft"
                                  : "border-line-strong bg-elevated text-ink-secondary hover:text-heading"
                              }`}
                            >
                              {src.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <span className="mb-1 block text-[11px] text-ink-secondary">
                        Tahun Minimal
                      </span>
                      <select
                        aria-label="Filter tahun minimal"
                        value={yearFrom}
                        onChange={(e) => {
                          const nextYear = e.target.value;
                          setYearFrom(nextYear);
                          if (searchResult && activeTab === "search") {
                            void runSearch(
                              searchResult.query,
                              undefined,
                              undefined,
                              1,
                              false,
                              false,
                              undefined,
                              nextYear
                            );
                          }
                        }}
                        className="w-full rounded-lg border border-line-strong bg-elevated px-2.5 py-1.5 text-xs text-ink"
                      >
                        <option value="">Semua Tahun</option>
                        <option value="2024">Sejak 2024</option>
                        <option value="2022">Sejak 2022</option>
                        <option value="2020">Sejak 2020</option>
                        <option value="2015">Sejak 2015</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1680px] flex-1 px-4 py-5 sm:px-6 lg:px-8"
        >
          {isOffline && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-warn/35 bg-warn/10 px-4 py-2 text-xs text-warn-soft">
              <WifiOff className="h-3.5 w-3.5 shrink-0" />
              <span>
                Koneksi terputus, menampilkan data yang tersimpan di perangkat ini.
              </span>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm ${
                notice.type === "error"
                  ? "border-danger/35 bg-danger/10 text-danger-soft"
                  : notice.type === "success"
                    ? "border-accent/35 bg-accent/10 text-ink-strong"
                    : "border-line-strong bg-surface text-ink-strong"
              }`}
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-accent-soft" />
                <span>{notice.message}</span>
              </div>
              <div className="flex items-center gap-2">
                {getSafeHttpUrl(notice.actionUrl) && (
                  <a
                    href={getSafeHttpUrl(notice.actionUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold underline"
                  >
                    {notice.actionLabel || "Buka"}
                  </a>
                )}
                <button
                  type="button"
                  aria-label="Tutup pemberitahuan"
                  onClick={() => setNotice(null)}
                  className="rounded p-1 hover:bg-line-strong/40"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {activeTab === "search" && isLanding && (
            <div className="animate-fade-up mx-auto w-full max-w-[780px] pb-10 pt-4 sm:pt-12">
              <div>
                <h1 className="editorial-serif text-[28px] font-medium leading-[1.15] tracking-[-0.02em] text-heading sm:text-[36px]">
                  {contentType === "book"
                    ? "Cari buku dan novel gratis lebih mudah"
                    : "Cari jurnal ilmiah lebih cepat & mudah"}
                </h1>
                <p className="mt-2 max-w-[66ch] text-[15px] leading-[1.6] text-ink-secondary">
                  {contentType === "book"
                    ? "Temukan buku ajar, referensi kampus, hingga novel klasik gratis yang bisa dibaca langsung di SmartSari, diterjemahkan, dan dicatat poin pentingnya."
                    : "Temukan artikel ilmiah internasional maupun nasional, baca terjemahan bahasa Indonesia, pahami poin pentingnya lebih cepat, dan buat daftar pustaka otomatis."}
                </p>
              </div>

              {/* Pre-search Content Type Switcher: Jurnal vs Buku & Novel */}
              <div
                role="group"
                aria-label="Pilih jenis bacaan sebelum mencari"
                className="mt-5 inline-flex items-center gap-1 rounded-xl border border-line-strong bg-surface p-1"
              >
                <button
                  type="button"
                  onClick={() => setContentType("journal")}
                  className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-2 rounded-lg px-3.5 text-[13px] font-semibold transition-colors sm:px-4 ${
                    contentType === "journal"
                      ? "bg-accent text-white"
                      : "text-ink-secondary hover:bg-elevated hover:text-heading"
                  }`}
                >
                  <FileText aria-hidden="true" className="h-4 w-4" />
                  <span>Jurnal Ilmiah</span>
                </button>
                <button
                  type="button"
                  onClick={() => setContentType("book")}
                  className={`inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-2 rounded-lg px-3.5 text-[13px] font-semibold transition-colors sm:px-4 ${
                    contentType === "book"
                      ? "bg-accent text-white"
                      : "text-ink-secondary hover:bg-elevated hover:text-heading"
                  }`}
                >
                  <BookOpen aria-hidden="true" className="h-4 w-4" />
                  <span>Buku &amp; Novel</span>
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  closeSuggestions();
                  void runSearch();
                }}
                className="command-console relative mt-3 flex min-h-[52px] items-center gap-2 rounded-xl border border-line-strong bg-surface px-3.5 sm:min-h-[56px] sm:px-4"
              >
                <Search aria-hidden="true" className="h-4.5 w-4.5 shrink-0 text-ink-muted" />
                <input
                  ref={searchInputRef}
                  type="search"
                  role="combobox"
                  aria-expanded={suggestOpen && searchSuggestions.length > 0}
                  aria-controls="sm-suggest-hero"
                  aria-autocomplete="list"
                  aria-activedescendant={
                    suggestOpen && suggestIndex >= 0
                      ? `sm-suggest-hero-opt-${suggestIndex}`
                      : undefined
                  }
                  aria-label={
                    contentType === "book"
                      ? "Cari buku, novel, atau penulis"
                      : "Cari artikel ilmiah, topik, atau DOI"
                  }
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setSuggestOpen(true);
                    setSuggestIndex(-1);
                  }}
                  onKeyDown={handleSuggestKeyDown}
                  onBlur={closeSuggestions}
                  placeholder={
                    contentType === "book"
                      ? "Cari judul buku, novel, atau nama penulis..."
                      : "Cari topik, judul artikel, atau nama penulis..."
                  }
                  className="search-pill-input min-w-0 flex-1 bg-transparent text-base text-heading placeholder:text-ink-muted"
                />
                {query.trim().length > 0 && (
                  <button
                    type="button"
                    aria-label="Bersihkan kata kunci"
                    onClick={() => {
                      setQuery("");
                      searchInputRef.current?.focus();
                    }}
                    className="inline-flex h-11 w-11 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-elevated hover:text-heading"
                  >
                    <X aria-hidden="true" className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="submit"
                  disabled={searching}
                  aria-label="Cari jurnal"
                  className="btn-tactile inline-flex min-h-[44px] sm:min-h-[40px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60 sm:px-5"
                >
                  {searching ? (
                    <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  ) : (
                    <span>Cari</span>
                  )}
                </button>
                {renderSuggestList("sm-suggest-hero")}
              </form>

              {/* Contoh pencarian: jalan pintas pengunjung baru */}
              <div
                aria-label="Contoh pencarian"
                className="mt-3 flex flex-wrap items-center gap-1.5"
              >
                <span className="text-xs font-medium text-ink-muted">Coba:</span>
                {(contentType === "book"
                  ? ["laskar pelangi", "metodologi penelitian", "psikologi perkembangan"]
                  : [
                      "machine learning pendidikan",
                      "media sosial motivasi belajar",
                      "metode kualitatif wawancara",
                    ]
                ).map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => {
                      setQuery(example);
                      void runSearch(example);
                    }}
                    className="btn-tactile inline-flex min-h-[36px] items-center rounded-full border border-line-strong bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-accent-soft/45 hover:text-heading"
                  >
                    {example}
                  </button>
                ))}
              </div>

              {/* Quiet Scope Controls Below Search Box */}
              <div className="mask-fade-x -mx-4 mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                {contentType === "journal" ? (
                  <>
                    {TIER_PRESETS.filter((p) => p.id !== "q1_q4").map((preset) => {
                      const active = tierPreset === preset.id;
                      const shortLabel =
                        preset.id === "all"
                          ? "Semua"
                          : preset.id === "q1"
                            ? "Terbaik"
                            : preset.id === "q1_q2"
                              ? "Pilihan"
                              : "Indonesia";
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setTierPreset(preset.id)}
                          className={`min-h-[44px] sm:min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border px-2.5 text-[13px] transition-colors ${
                            active
                              ? "border-accent/40 bg-accent/10 font-semibold text-accent-soft"
                              : "border-line bg-surface font-medium text-ink-secondary hover:border-line-hover hover:text-heading"
                          }`}
                        >
                          <span className="sm:hidden">{shortLabel}</span>
                          <span className="hidden sm:inline">{preset.label}</span>
                        </button>
                      );
                    })}
                    <span
                      aria-hidden="true"
                      className="mx-1 hidden h-4 w-px bg-line-strong sm:inline-block"
                    />
                  </>
                ) : (
                  <span className="inline-flex min-h-[44px] sm:min-h-[34px] shrink-0 items-center rounded-lg border border-accent/30 bg-accent/8 px-2.5 text-[13px] font-medium text-accent-soft">
                    Buku &amp; Novel Gratis
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setPdfOnly((v) => !v)}
                  className={`min-h-[44px] sm:min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border px-2.5 text-[13px] transition-colors ${
                    pdfOnly
                      ? "border-accent/40 bg-accent/10 font-semibold text-accent-soft"
                      : "border-line bg-surface font-medium text-ink-secondary hover:border-line-hover hover:text-heading"
                  }`}
                >
                  <span className="sm:hidden">Baca Gratis</span>
                  <span className="hidden sm:inline">Bisa Dibaca Gratis</span>
                </button>
              </div>

              <p className="mt-2.5 text-[13px] text-ink-secondary">
                Baru pertama kali pakai?{" "}
                <button
                  type="button"
                  onClick={() => openGuide("")}
                  className="font-semibold text-accent-soft hover:underline"
                >
                  Lihat panduan &amp; kamus istilah
                </button>
              </p>

              {/* Contextual Quick-Start Sections */}
              <div className="mt-8 space-y-6">
                {!loadingSidebar && history.length > 0 && (
                  <section>
                    <h2 className="mb-2 text-[13px] font-semibold text-ink-secondary">
                      Lanjutkan pencarian
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {history.slice(0, 4).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => void runSearch(item.query)}
                          className="min-h-[36px] max-w-full rounded-lg border border-line bg-surface px-3 py-1.5 text-left text-[13px] text-ink-primary transition-colors hover:border-line-hover hover:bg-elevated/50 sm:max-w-[360px]"
                        >
                          <span className="block max-w-full truncate">
                            {item.query}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-ink-muted">
                            {[
                              item.resultCount > 0
                                ? `${item.resultCount} hasil`
                                : null,
                              formatRelativeAge(item.createdAt, historyRefTime || Date.now()),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {projects.length > 0 && (
                  <section>
                    <h2 className="mb-2 text-[13px] font-semibold text-ink-secondary">
                      Proyek riset aktif
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      {projects.map((proj) => (
                        <button
                          key={proj.id}
                          type="button"
                          onClick={() => {
                            setSelectedProjectId(proj.id);
                            setActiveTab("bookmarks");
                          }}
                          className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-[13px] text-heading transition-colors hover:border-line-hover hover:bg-elevated/50"
                        >
                          <FolderOpen aria-hidden="true" className="h-3.5 w-3.5 text-accent-soft" />
                          <span>{proj.name}</span>
                          <span className="tabular-nums text-xs text-ink-muted">
                            {proj.bookmarkCount}
                          </span>
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                <section>
                  <h2 className="mb-2.5 text-[13px] font-semibold text-ink-secondary">
                    Contoh topik
                  </h2>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {(contentType === "book"
                      ? BOOK_STARTER_SUGGESTIONS
                      : STARTER_SUGGESTIONS
                    ).map((item) => (
                      <button
                        key={item.query}
                        type="button"
                        onClick={() => void runSearch(item.query)}
                        className="rounded-xl border border-line bg-surface p-3.5 text-left transition-colors hover:border-line-hover hover:bg-elevated/45"
                      >
                        <div className="text-[15px] font-semibold text-heading">
                          {item.label}
                        </div>
                        <p className="mt-1 text-[13px] leading-snug text-ink-secondary">
                          {item.desc}
                        </p>
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {activeTab === "search" && !isLanding && (
            <div>
              <h1 className="sr-only">
                Hasil pencarian untuk {searchResult?.query || query}
              </h1>
              {searchError && (
                <div className="mb-4 rounded-xl border border-danger/35 bg-danger/10 p-3.5 text-sm text-danger-soft">
                  {searchError}
                </div>
              )}

              {searching && (
                <div className="lg:grid lg:grid-cols-[232px_minmax(0,1fr)] 2xl:grid-cols-[232px_minmax(0,1fr)_300px] lg:gap-7">
                  <div className="hidden lg:block" />
                  <div className="min-w-0">
                    <div className="mb-3 flex items-center gap-2 text-xs text-ink-secondary">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-soft" />
                      <span>
                        {contentType === "book"
                      ? "Mencari buku dan novel terbuka..."
                      : "Mencari artikel ilmiah dari berbagai perpustakaan..."}
                      </span>
                    </div>
                    <div className="divide-y divide-line">
                      {[1, 2, 3, 4].map((n) => (
                        <div key={n} className="animate-pulse motion-reduce:animate-none space-y-2.5 py-5">
                          <div className="h-4 w-28 rounded bg-elevated" />
                          <div className="h-5 w-4/5 rounded bg-elevated" />
                          <div className="h-3.5 w-1/2 rounded bg-surface" />
                          <div className="h-14 w-full rounded-lg bg-surface" />
                          <div className="flex gap-2 pt-1">
                            <div className="h-8 w-24 rounded-lg bg-elevated" />
                            <div className="h-8 w-20 rounded-lg bg-surface" />
                            <div className="h-8 w-20 rounded-lg bg-surface" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {!searching && searchResult && (
                <>
                  {/* Mobile Quick Switcher: Jurnal vs Buku */}
                  <div className="mb-3 flex items-center justify-between gap-2 md:hidden">
                    <div
                      role="group"
                      aria-label="Pilih jenis bacaan"
                      className="inline-flex items-center rounded-lg border border-line-strong bg-surface p-0.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (contentType === "journal") return;
                          setContentType("journal");
                          void runSearch(searchResult.query, undefined, undefined, 1, false, false, undefined, undefined, undefined, "journal");
                        }}
                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 font-semibold transition-colors ${
                          contentType === "journal"
                            ? "bg-accent text-white"
                            : "text-ink-secondary hover:text-heading"
                        }`}
                      >
                        <FileText aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>Jurnal</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (contentType === "book") return;
                          setContentType("book");
                          void runSearch(searchResult.query, undefined, undefined, 1, false, false, undefined, undefined, undefined, "book");
                        }}
                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 font-semibold transition-colors ${
                          contentType === "book"
                            ? "bg-accent text-white"
                            : "text-ink-secondary hover:text-heading"
                        }`}
                      >
                        <BookOpen aria-hidden="true" className="h-3.5 w-3.5" />
                        <span>Buku</span>
                      </button>
                    </div>
                  </div>

                  <div className="lg:grid lg:grid-cols-[232px_minmax(0,1fr)] 2xl:grid-cols-[232px_minmax(0,1fr)_300px] lg:items-start lg:gap-7">
                    {/* Column 1: Desktop Sticky Faceted Filter Rail */}
                    <aside className="hidden space-y-6 lg:sticky lg:top-[76px] lg:block">
                      {contentType === "journal" && (
                        <div>
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <h2 className="text-xs font-semibold text-heading">
                              Kualitas Jurnal
                            </h2>
                            <button
                              type="button"
                              onClick={() => openGuide("Q1")}
                              className="text-[11px] font-medium text-accent-soft hover:underline"
                            >
                              Arti?
                            </button>
                          </div>
                          <div className="space-y-0.5">
                            {TIER_PRESETS.map((preset) => {
                              const active = tierPreset === preset.id;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  onClick={() => {
                                    setTierPreset(preset.id);
                                    void runSearch(
                                      searchResult.query,
                                      undefined,
                                      preset.id,
                                      1,
                                      false
                                    );
                                  }}
                                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors ${
                                    active
                                      ? "bg-accent/10 font-semibold text-accent-soft"
                                      : "text-ink-body hover:bg-elevated hover:text-heading"
                                  }`}
                                >
                                  <span>{preset.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                    <div className="border-t border-line pt-4">
                      <h2 className="mb-2 text-xs font-semibold text-heading">
                        File Bacaan
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          const nextPdfOnly = !pdfOnly;
                          setPdfOnly(nextPdfOnly);
                          void runSearch(
                            searchResult.query,
                            nextPdfOnly,
                            undefined,
                            1,
                            false
                          );
                        }}
                        className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left text-[13px] transition-colors ${
                          pdfOnly
                            ? "border-ok/40 bg-ok/10 font-semibold text-ok-soft"
                            : "border-line bg-surface text-ink-body hover:border-line-hover hover:text-heading"
                        }`}
                      >
                        <span>Hanya yang ada PDF gratis</span>
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            pdfOnly
                              ? "border-ok-solid bg-ok-solid text-white"
                              : "border-line-strong bg-canvas"
                          }`}
                        >
                          {pdfOnly && <Check className="h-3 w-3" />}
                        </span>
                      </button>
                    </div>

                    <div className="border-t border-line pt-4">
                      <label
                        htmlFor="desktop-rail-year"
                        className="mb-2 block text-xs font-semibold text-heading"
                      >
                        Tahun Terbit
                      </label>
                      <select
                        id="desktop-rail-year"
                        value={yearFrom}
                        onChange={(e) => {
                          const nextYear = e.target.value;
                          setYearFrom(nextYear);
                          void runSearch(
                            searchResult.query,
                            undefined,
                            undefined,
                            1,
                            false,
                            false,
                            undefined,
                            nextYear
                          );
                        }}
                        className="w-full rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-[13px] text-ink focus:border-accent"
                      >
                        <option value="">Semua Tahun</option>
                        <option value="2024">Sejak 2024</option>
                        <option value="2022">Sejak 2022</option>
                        <option value="2020">Sejak 2020</option>
                        <option value="2015">Sejak 2015</option>
                        <option value="2010">Sejak 2010</option>
                      </select>
                    </div>

                    <div className="border-t border-line pt-4">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <h2 className="text-xs font-semibold text-heading">
                          Sumber Pencarian
                        </h2>
                        <button
                          type="button"
                          onClick={() => openGuide("OpenAlex")}
                          className="text-[11px] font-medium text-accent-soft hover:underline"
                        >
                          Arti?
                        </button>
                      </div>
                      <div className="space-y-1">
                        {ALL_SOURCES.map((src) => {
                          const active = selectedSources.includes(src.id);
                          return (
                            <button
                              key={src.id}
                              type="button"
                              onClick={() => toggleSource(src.id)}
                              className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left text-[13px] text-ink-body hover:bg-elevated hover:text-heading"
                            >
                              <span>{src.label}</span>
                              <span
                                className={`flex h-4 w-4 items-center justify-center rounded border ${
                                  active
                                    ? "border-accent bg-accent text-white"
                                    : "border-line-strong bg-canvas"
                                }`}
                              >
                                {active && <Check className="h-3 w-3" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {searchResult.papers.length > 3 && (
                      <div className="border-t border-line pt-4">
                        <label
                          htmlFor="desktop-rail-filter"
                          className="mb-2 block text-xs font-semibold text-heading"
                        >
                          Saring dalam hasil
                        </label>
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                          <input
                            id="desktop-rail-filter"
                            type="search"
                            value={resultFilter}
                            onChange={(e) => setResultFilter(e.target.value)}
                            placeholder="Judul atau penulis..."
                            className="min-h-[34px] w-full rounded-lg border border-line-strong bg-surface py-1 pl-8 pr-2.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent"
                          />
                        </div>
                      </div>
                    )}

                    {groupedResults.length > 1 && (
                      <nav
                        aria-label="Lompat ke peringkat"
                        className="border-t border-line pt-4"
                      >
                        <h2 className="mb-2 text-xs font-semibold text-heading">
                          Lompat ke Peringkat
                        </h2>
                        <div className="space-y-0.5">
                          {groupedResults.map((group) => (
                            <a
                              key={group.tier}
                              href={`#rank-${group.tier}`}
                              className="flex items-center justify-between rounded-lg px-2 py-1 text-[13px] text-ink-secondary hover:bg-elevated hover:text-heading"
                            >
                              <span>{group.meta.badge}</span>
                              <span className="tabular-nums text-xs text-ink-muted">
                                {group.papers.length}
                              </span>
                            </a>
                          ))}
                        </div>
                      </nav>
                    )}

                    {(yearFrom ||
                      selectedSources.length < ALL_SOURCES.length ||
                      pdfOnly ||
                      tierPreset !== "all" ||
                      resultFilter.trim().length > 0) && (
                      <button
                        type="button"
                        onClick={() => {
                          const allSrc: SearchSource[] = [
                            "openalex",
                            "europepmc",
                            "crossref",
                          ];
                          setTierPreset("all");
                          setPdfOnly(false);
                          setYearFrom("");
                          setSelectedSources(allSrc);
                          setResultFilter("");
                          void runSearch(
                            searchResult.query,
                            false,
                            "all",
                            1,
                            false,
                            false,
                            undefined,
                            "",
                            allSrc
                          );
                        }}
                        className="w-full rounded-lg border border-line-strong bg-surface py-1.5 text-xs font-medium text-ink-secondary hover:bg-elevated hover:text-heading"
                      >
                        Reset semua filter
                      </button>
                    )}
                  </aside>

                  {/* Column 2: Full-Width Fluid Main Reading Stream */}
                  <div className="min-w-0">
                    {/* Single Clean Results Summary & Utility Row */}
                    <div className="mb-3 flex items-center justify-between gap-2 border-b border-line pb-2.5">
                      <div className="min-w-0 flex-1 text-[13px] text-ink-secondary sm:text-sm">
                        <span>
                          <strong className="font-semibold tabular-nums text-heading">
                            {searchResult.total} artikel
                          </strong>{" "}
                          untuk &ldquo;{searchResult.query}&rdquo;
                        </span>
                        {searchSyncBadge && (
                          <span className="ml-2 text-xs text-ink-muted">
                            {searchSyncBadge}
                          </span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void runSearch(
                              searchResult.query,
                              undefined,
                              undefined,
                              1,
                              false,
                              true
                            )
                          }
                          aria-label="Muat ulang hasil pencarian"
                          title="Muat ulang hasil pencarian"
                          className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg px-2 text-xs font-medium text-ink-secondary hover:bg-elevated hover:text-heading sm:px-2.5"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Muat ulang</span>
                        </button>

                        <button
                          type="button"
                          aria-label="Bagikan tautan pencarian"
                          onClick={() => {
                            void navigator.clipboard
                              .writeText(window.location.href)
                              .then(() => {
                                setCopiedShareLink(true);
                                setTimeout(() => setCopiedShareLink(false), 1800);
                              })
                              .catch(() => {});
                          }}
                          className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg px-2 text-xs font-medium text-ink-secondary hover:bg-elevated hover:text-heading sm:px-2.5"
                        >
                          {copiedShareLink ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-ok" />
                              <span className="hidden text-ok sm:inline">Tersalin</span>
                            </>
                          ) : (
                            <>
                              <Share2 className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Bagikan</span>
                            </>
                          )}
                        </button>

                        {searchResult.papers.length >= 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              const topFive = groupedResults
                                .flatMap((g) => g.papers)
                                .slice(0, 5);
                              const nextMap: Record<string, JournalPaper> = {};
                              for (const p of topFive) {
                                nextMap[p.paperKey] = p;
                              }
                              setSelectedPapersMap(nextMap);
                            }}
                            className="hidden min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-2.5 text-xs font-medium text-ink-strong hover:bg-elevated lg:inline-flex xl:hidden"
                          >
                            <Table2 className="h-3.5 w-3.5 text-accent-soft" />
                            <span>Pilih 5 Teratas</span>
                          </button>
                        )}

                        {searchResult.papers.length > 0 && (
                          <button
                            type="button"
                            disabled={loadingBrief}
                            onClick={() => {
                              if (searchBrief) {
                                setSearchBrief(null);
                              } else {
                                void handleGenerateBrief();
                              }
                            }}
                            className={`hidden min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors disabled:opacity-60 lg:inline-flex xl:hidden ${
                              searchBrief
                                ? "border-accent bg-accent/12 text-accent-soft"
                                : "border-accent/35 bg-accent/8 text-accent-soft hover:bg-accent/15"
                            }`}
                          >
                            {loadingBrief ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <BookOpen className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {loadingBrief
                                ? "Menyusun..."
                                : searchBrief
                                  ? "Tutup Ringkasan"
                                  : "Ringkasan"}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Single Compact Mobile Filter & AI Strip */}
                    <div className="mask-fade-x -mx-4 mb-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar px-4 pb-0.5 lg:hidden">
                      <button
                        type="button"
                        onClick={() => setShowMobileFilterSheet(true)}
                        className="btn-tactile inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-2.5 text-xs font-semibold text-heading"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5 text-accent-soft" />
                        <span>Filter</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const nextPdfOnly = !pdfOnly;
                          setPdfOnly(nextPdfOnly);
                          void runSearch(
                            searchResult.query,
                            nextPdfOnly,
                            undefined,
                            1,
                            false
                          );
                        }}
                        className={`btn-tactile inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                          pdfOnly
                            ? "border-ok/40 bg-ok/12 text-ok-soft"
                            : "border-line-strong bg-surface text-ink-secondary"
                        }`}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>PDF Gratis</span>
                      </button>

                      {searchResult.papers.length > 0 && (
                        <button
                          type="button"
                          disabled={loadingBrief}
                          onClick={() => {
                            if (searchBrief) {
                              setSearchBrief(null);
                            } else {
                              void handleGenerateBrief();
                            }
                          }}
                          className={`btn-tactile inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold disabled:opacity-60 ${
                            searchBrief
                              ? "border-accent bg-accent/12 text-accent-soft"
                              : "border-accent/35 bg-accent/8 text-accent-soft"
                          }`}
                        >
                          {loadingBrief ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <BookOpen className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {loadingBrief
                              ? "Menyusun..."
                              : searchBrief
                                ? "Tutup"
                                : "Ringkasan"}
                          </span>
                        </button>
                      )}

                      {searchResult.papers.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            const topFive = groupedResults
                              .flatMap((g) => g.papers)
                              .slice(0, 5);
                            const nextMap: Record<string, JournalPaper> = {};
                            for (const p of topFive) {
                              nextMap[p.paperKey] = p;
                            }
                            setSelectedPapersMap(nextMap);
                          }}
                          className="btn-tactile inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-2.5 text-xs font-medium text-ink-strong"
                        >
                          <Table2 className="h-3.5 w-3.5 text-accent-soft" />
                          <span>Pilih 5</span>
                        </button>
                      )}
                    </div>

                    {/* Expandable AI Research Brief Panel (< xl screens) */}
                    {searchBrief && (
                      <div className="animate-panel-open mb-5 space-y-3 rounded-xl border border-line-strong bg-surface p-4 xl:hidden">
                        <div className="flex items-center justify-between gap-2 border-b border-line pb-2.5">
                          <div className="flex items-center gap-2">
                            <BookOpen className="h-4 w-4 text-accent-soft" />
                            <span className="text-sm font-semibold text-heading">
                              Ringkasan Hasil
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSearchBrief(null)}
                            aria-label="Tutup ringkasan hasil"
                            className="rounded-lg p-1 text-ink-secondary hover:bg-elevated hover:text-heading"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <p className="text-[15px] leading-[1.6] text-ink-strong">
                          <FootnoteLinkedText
                            text={searchBrief.overview}
                            idPrefix="search-paper-"
                            maxIndex={searchResult.papers.length}
                            titles={searchResult.papers.map((p) => p.title)}
                          />
                        </p>

                        {searchBrief.keyFindings.length > 0 && (
                          <ul className="list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed text-ink-body">
                            {searchBrief.keyFindings.map((item, idx) => (
                              <li key={idx}>
                                <FootnoteLinkedText
                                  text={item}
                                  idPrefix="search-paper-"
                                  maxIndex={searchResult.papers.length}
                                  titles={searchResult.papers.map((p) => p.title)}
                                />
                              </li>
                            ))}
                          </ul>
                        )}

                        <div className="grid gap-2.5 pt-1 text-[13px] sm:grid-cols-2">
                          <div className="rounded-lg bg-elevated/70 p-3">
                            <span className="block font-semibold text-accent-soft">
                              Metode yang Sering Dipakai
                            </span>
                            <p className="mt-1 text-ink-body">
                              {searchBrief.dominantMethods}
                            </p>
                          </div>
                          <div className="rounded-lg bg-elevated/70 p-3">
                            <span className="block font-semibold text-accent-soft">
                              Artikel Saran Baca Pertama
                            </span>
                            <p className="mt-1 text-ink-body">
                              {searchBrief.topRecommendation}
                            </p>
                          </div>
                        </div>

                        {searchBrief.suggestedQueries.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <span className="text-xs font-medium text-ink-secondary">
                              Saran topik lanjutan:
                            </span>
                            {searchBrief.suggestedQueries.map((sq, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => void runSearch(sq.query)}
                                className="btn-tactile rounded-lg border border-line-strong bg-elevated/70 px-2.5 py-1 text-xs font-medium text-ink-strong hover:border-line-hover hover:text-heading"
                              >
                                {sq.label}: &ldquo;{sq.query}&rdquo;
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {searchResult.papers.length === 0 ? (
                      <div className="rounded-xl border border-line bg-surface p-8 text-center">
                        <p className="text-base font-semibold text-heading">
                          Tidak ada artikel yang cocok
                        </p>
                        <p className="mt-1 text-sm text-ink-secondary">
                          Coba kata kunci lebih umum atau matikan filter Hanya yang ada PDF gratis.
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-8">
                          {groupedResults.map((group, idx) => (
                            <section
                              key={group.tier}
                              id={`rank-${group.tier}`}
                              aria-label={group.meta.title}
                              style={{
                                animationDelay: `${Math.min(idx * 45, 180)}ms`,
                              }}
                              className="animate-fade-up scroll-mt-32"
                            >
                              <div className="mb-1 flex items-baseline justify-between gap-3 border-b border-line pb-2">
                                <div className="flex items-baseline gap-2">
                                  <span
                                    className={`text-sm font-semibold ${
                                      group.meta.priority
                                        ? "text-accent-soft"
                                        : "text-ink-strong"
                                    }`}
                                  >
                                    {group.meta.badge}
                                  </span>
                                  <h2 className="text-[15px] font-semibold text-heading">
                                    {group.meta.title}
                                  </h2>
                                </div>
                                <span className="shrink-0 whitespace-nowrap tabular-nums text-xs text-ink-muted">
                                  {group.papers.length} artikel
                                </span>
                              </div>

                              <div className="-mx-4 divide-y divide-line bg-surface px-4 sm:mx-0 sm:bg-transparent sm:px-0">
                                {group.papers.map((paper) => {
                                  const savedEntry = bookmarkedMap.get(
                                    paper.paperKey
                                  );
                                  const globalIdx =
                                    (searchResult.papers.findIndex(
                                      (p) => p.paperKey === paper.paperKey
                                    ) ?? -1) + 1;
                                  return (
                                    <div
                                      key={paper.paperKey}
                                      id={
                                        globalIdx > 0
                                          ? `search-paper-${globalIdx}`
                                          : undefined
                                      }
                                      className="scroll-mt-24"
                                    >
                                      <PaperCard
                                        paper={paper}
                                        isBookmarked={Boolean(savedEntry)}
                                        onToggleBookmark={handleToggleBookmark}
                                        onDownloadPdf={handleDownloadPdf}
                                        onOpenReader={(
                                          p,
                                          autoTranslate = false
                                        ) =>
                                          setReaderState({
                                            paper: p,
                                            autoTranslate,
                                          })
                                        }
                                        onConvertWord={handleConvertWord}
                                        downloadingPdfKey={downloadingPdfKey}
                                        convertingKey={convertingKey}
                                        selectedForMatrix={Boolean(
                                          selectedPapersMap[paper.paperKey]
                                        )}
                                        onToggleSelectMatrix={
                                          handleToggleSelectMatrix
                                        }
                                        onOpenNetwork={(p) =>
                                          setNetworkState({
                                            paper: p,
                                            trail: [p],
                                            activeTab: "citing",
                                          })
                                        }
                                        onOpenGuide={openGuide}
                                        bookmarkId={savedEntry?.id}
                                        projectId={savedEntry?.projectId ?? null}
                                        note={savedEntry?.note ?? null}
                                        projects={projects}
                                        onUpdateBookmarkMeta={
                                          handleUpdateBookmarkMeta
                                        }
                                        onCreateProjectQuick={
                                          handleCreateProjectQuick
                                        }
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            </section>
                          ))}
                        </div>

                        {searchResult.hasMore && (
                          <div className="mt-8 flex justify-center">
                            <button
                              type="button"
                              disabled={loadingMore}
                              onClick={() =>
                                void runSearch(
                                  searchResult.query,
                                  undefined,
                                  undefined,
                                  (searchResult.page ?? 1) + 1,
                                  true
                                )
                              }
                              className="btn-tactile inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface px-5 py-2.5 text-sm font-medium text-ink hover:bg-elevated hover:text-heading disabled:opacity-60"
                            >
                              {loadingMore && (
                                <Loader2 className="h-4 w-4 animate-spin text-accent-soft" />
                              )}
                              {loadingMore
                                ? "Memuat artikel berikutnya..."
                                : "Muat Lebih Banyak Artikel"}
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Column 3: Desktop Right Sticky Companion Rail (xl+) */}
                  <aside
                    aria-label="Asisten riset dan kamus istilah"
                    className="hidden divide-y divide-line border-l border-line pl-6 2xl:sticky 2xl:top-[76px] 2xl:block"
                  >
                    {/* Section 1: Search Summary */}
                    <section className="pb-5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-xs font-semibold text-heading">
                          Ringkasan hasil
                        </h2>
                        {searchBrief && (
                          <button
                            type="button"
                            onClick={() => setSearchBrief(null)}
                            aria-label="Tutup ringkasan"
                            className="rounded-md p-1 text-ink-muted hover:bg-elevated hover:text-heading"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      {!searchBrief ? (
                        <div className="mt-1.5">
                          <p className="text-[13px] leading-relaxed text-ink-secondary">
                            Ringkas pola temuan dan urutan artikel utama dari
                            pencarian ini.
                          </p>
                          <button
                            type="button"
                            disabled={
                              loadingBrief || searchResult.papers.length === 0
                            }
                            onClick={() => void handleGenerateBrief()}
                            className="btn-tactile mt-3 inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
                          >
                            {loadingBrief && (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            )}
                            <span>
                              {loadingBrief
                                ? "Menyusun ringkasan..."
                                : "Buat Ringkasan"}
                            </span>
                          </button>
                        </div>
                      ) : (
                        <div className="mt-2.5 max-h-[42vh] space-y-3 overflow-y-auto pr-1 text-[13px]">
                          <p className="leading-relaxed text-ink-strong">
                            <FootnoteLinkedText
                              text={searchBrief.overview}
                              idPrefix="search-paper-"
                              maxIndex={searchResult.papers.length}
                              titles={searchResult.papers.map((p) => p.title)}
                            />
                          </p>

                          {searchBrief.keyFindings.length > 0 && (
                            <ul className="list-disc space-y-1 pl-4 leading-relaxed text-ink-body">
                              {searchBrief.keyFindings.map((item, idx) => (
                                <li key={idx}>
                                  <FootnoteLinkedText
                                    text={item}
                                    idPrefix="search-paper-"
                                    maxIndex={searchResult.papers.length}
                                    titles={searchResult.papers.map(
                                      (p) => p.title
                                    )}
                                  />
                                </li>
                              ))}
                            </ul>
                          )}

                          <div className="space-y-2 border-t border-line pt-2.5 text-xs">
                            <div>
                              <span className="block font-semibold text-heading">
                                Metode populer
                              </span>
                              <p className="mt-0.5 text-ink-secondary">
                                {searchBrief.dominantMethods}
                              </p>
                            </div>
                            <div>
                              <span className="block font-semibold text-heading">
                                Saran baca pertama
                              </span>
                              <p className="mt-0.5 text-ink-secondary">
                                {searchBrief.topRecommendation}
                              </p>
                            </div>
                          </div>

                          {searchBrief.suggestedQueries.length > 0 && (
                            <div className="space-y-1.5 border-t border-line pt-2.5">
                              <span className="block text-[11px] font-semibold text-ink-secondary">
                                Topik terkait:
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {searchBrief.suggestedQueries.map((sq, idx) => (
                                  <button
                                    key={idx}
                                    type="button"
                                    onClick={() => void runSearch(sq.query)}
                                    className="rounded-md border border-line-strong bg-surface px-2 py-1 text-left text-[11px] font-medium text-ink-strong hover:border-line-hover hover:text-heading"
                                  >
                                    {sq.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </section>

                    {/* Section 2: Quick Article Comparison */}
                    {searchResult.papers.length >= 2 && (
                      <section className="py-5">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="text-xs font-semibold text-heading">
                            Bandingkan artikel
                          </h2>
                          {selectedMatrixList.length > 0 && (
                            <span className="tabular-nums text-xs font-semibold text-accent-soft">
                              {selectedMatrixList.length} dipilih
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 text-[13px] leading-relaxed text-ink-secondary">
                          Pilih 2 sampai 5 artikel untuk menyusun tabel
                          perbandingan metode dan hasil.
                        </p>
                        <div className="mt-3 flex flex-col gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const topFive = groupedResults
                                .flatMap((g) => g.papers)
                                .slice(0, 5);
                              const nextMap: Record<string, JournalPaper> = {};
                              for (const p of topFive) {
                                nextMap[p.paperKey] = p;
                              }
                              setSelectedPapersMap(nextMap);
                            }}
                            className="btn-tactile inline-flex min-h-[36px] w-full items-center justify-center rounded-lg border border-line-strong bg-surface px-3 text-xs font-medium text-ink-strong hover:bg-elevated hover:text-heading"
                          >
                            Pilih 5 Teratas
                          </button>

                          {selectedMatrixList.length >= 2 && (
                            <button
                              type="button"
                              disabled={buildingMatrix}
                              onClick={() => void handleBuildMatrix()}
                              className="btn-tactile inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                            >
                              {buildingMatrix && (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              )}
                              <span>
                                {buildingMatrix
                                  ? "Menyusun tabel..."
                                  : `Buat Tabel Perbandingan (${selectedMatrixList.length})`}
                              </span>
                            </button>
                          )}
                        </div>
                      </section>
                    )}

                    {/* Section 3: Compact Plain-Indonesian Glossary */}
                    <section className="pt-5">
                      <h2 className="text-xs font-semibold text-heading">
                        Kamus singkat
                      </h2>
                      <dl className="mt-2.5 space-y-2.5 text-xs">
                        {QUICK_GLOSSARY_ITEMS.map((item) => (
                          <div key={item.id}>
                            <dt>
                              <button
                                type="button"
                                onClick={() => openGuide(item.searchKey)}
                                className="font-semibold text-heading hover:text-accent-soft hover:underline"
                              >
                                {item.term}
                              </button>
                            </dt>
                            <dd className="mt-0.5 leading-relaxed text-ink-secondary">
                              {item.shortDesc}
                            </dd>
                          </div>
                        ))}
                      </dl>
                      <button
                        type="button"
                        onClick={() => openGuide("")}
                        className="mt-3 text-xs font-semibold text-accent-soft hover:underline"
                      >
                        Lihat semua istilah di Panduan
                      </button>
                    </section>
                  </aside>
                </div>
                </>
              )}
            </div>
          )}

          {activeTab === "bookmarks" && (
            <section className="lg:grid lg:grid-cols-[232px_minmax(0,1fr)] 2xl:grid-cols-[232px_minmax(0,1fr)_288px] lg:items-start lg:gap-7">
              {/* Desktop Left Project Folder Rail */}
              <aside className="hidden space-y-4 border-r border-line pr-5 lg:block">
                <div className="flex items-center justify-between border-b border-line pb-2">
                  <span className="text-xs font-semibold text-heading">
                    Folder Koleksi
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNewProjectInput((v) => !v)}
                    className="inline-flex items-center gap-0.5 text-xs font-medium text-accent-soft hover:underline"
                  >
                    <Plus aria-hidden="true" className="h-3 w-3" />
                    <span>Baru</span>
                  </button>
                </div>

                {showNewProjectInput && (
                  <form
                    onSubmit={(e) => void handleCreateProject(e)}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      aria-label="Nama folder koleksi baru"
                      value={newProjectName}
                      onChange={(e) => setNewProjectName(e.target.value)}
                      placeholder="Nama folder baru..."
                      className="min-w-0 flex-1 rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-xs text-heading placeholder:text-ink-muted focus:border-accent"
                    />
                    <button
                      type="submit"
                      disabled={creatingProject || !newProjectName.trim()}
                      className="rounded-md bg-heading px-2.5 py-1.5 text-xs font-semibold text-canvas disabled:opacity-50"
                    >
                      Simpan
                    </button>
                  </form>
                )}

                <ul className="space-y-1">
                  <li>
                    <button
                      type="button"
                      onClick={() => setSelectedProjectId(null)}
                      className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                        !selectedProjectId
                          ? "bg-elevated font-semibold text-heading"
                          : "text-ink-secondary hover:bg-elevated/60 hover:text-heading"
                      }`}
                    >
                      <span>Semua Tersimpan</span>
                      <span className="tabular-nums text-[11px] text-ink-muted">
                        {bookmarks.length}
                      </span>
                    </button>
                  </li>
                  {projects.map((proj) => (
                    <li key={proj.id} className="group flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedProjectId(proj.id)}
                        className={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                          selectedProjectId === proj.id
                            ? "bg-elevated font-semibold text-heading"
                            : "text-ink-secondary hover:bg-elevated/60 hover:text-heading"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <FolderOpen aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-accent-soft" />
                          <span className="truncate">{proj.name}</span>
                        </span>
                        <span className="shrink-0 tabular-nums text-[11px] text-ink-muted">
                          {proj.bookmarkCount}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus folder ${proj.name}`}
                        onClick={() => void handleDeleteProject(proj.id)}
                        className="shrink-0 rounded p-1 text-ink-muted opacity-0 transition-opacity hover:text-danger group-hover:opacity-100 focus:opacity-100"
                      >
                        <X aria-hidden="true" className="h-3 w-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              </aside>

              <div className="min-w-0">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 md:border-b md:border-line md:pb-3">
                <h1 className="sr-only md:not-sr-only md:text-xl md:font-semibold md:text-heading">
                  {selectedProjectId
                    ? projects.find((p) => p.id === selectedProjectId)
                        ?.name || "Folder Koleksi"
                    : "Artikel Tersimpan"}{" "}
                  ({filteredBookmarks.length})
                </h1>
                {bookmarks.length > 0 && (
                  <div className="relative w-full sm:w-64">
                    <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                    <input
                      type="search"
                      aria-label="Cari di artikel tersimpan"
                      value={bookmarksFilter}
                      onChange={(e) => setBookmarksFilter(e.target.value)}
                      placeholder="Cari di artikel tersimpan..."
                      className="min-h-[44px] w-full rounded-lg border border-line-strong bg-surface py-1.5 pl-8 pr-3 text-base text-ink placeholder:text-ink-muted focus:border-accent sm:min-h-[36px] sm:text-xs"
                    />
                  </div>
                )}
              </div>

              <div className="mask-fade-x -mx-4 mb-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar px-4 pb-1 lg:hidden">
                <button
                  type="button"
                  onClick={() => setSelectedProjectId(null)}
                  className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-lg border px-3 py-1 text-xs transition-colors ${
                    !selectedProjectId
                      ? "border-line-hover bg-elevated font-semibold text-heading"
                      : "border-line bg-surface font-medium text-ink-secondary hover:text-heading"
                  }`}
                >
                  Semua ({bookmarks.length})
                </button>
                {projects.map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => setSelectedProjectId(proj.id)}
                    className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1 text-xs transition-colors ${
                      selectedProjectId === proj.id
                        ? "border-line-hover bg-elevated font-semibold text-heading"
                        : "border-line bg-surface font-medium text-ink-secondary hover:text-heading"
                    }`}
                  >
                    <FolderOpen aria-hidden="true" className="h-3 w-3 text-accent-soft" />
                    <span>{proj.name}</span>
                    <span className="tabular-nums text-[11px] text-ink-muted">
                      {proj.bookmarkCount}
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowNewProjectInput((v) => !v)}
                  className="inline-flex min-h-[44px] sm:min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-dashed border-line-strong px-2.5 py-1 text-xs font-medium text-accent-soft hover:border-accent"
                >
                  <Plus aria-hidden="true" className="h-3 w-3" />
                  <span>Folder Baru</span>
                </button>
              </div>

              {showNewProjectInput && (
                <form
                  onSubmit={(e) => void handleCreateProject(e)}
                  className="mb-3 flex max-w-xs items-center gap-1.5 lg:hidden"
                >
                  <input
                    type="text"
                    aria-label="Nama folder koleksi baru"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    placeholder="Nama folder baru..."
                    className="min-h-[44px] sm:min-h-[36px] min-w-0 flex-1 rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-base text-heading placeholder:text-ink-muted focus:border-accent sm:text-xs"
                  />
                  <button
                    type="submit"
                    disabled={creatingProject || !newProjectName.trim()}
                    className="rounded-md bg-heading px-3 py-1.5 text-xs font-semibold text-canvas disabled:opacity-50"
                  >
                    Simpan
                  </button>
                </form>
              )}

              {filteredBookmarks.length > 0 && (
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  {filteredBookmarks.length >= 2 && (
                    <button
                      type="button"
                      disabled={buildingMatrix}
                      onClick={() =>
                        void handleBuildMatrix(
                          filteredBookmarks.slice(0, 5).map((b) => ({
                            paperKey: b.paperKey,
                            title: b.title,
                            authors: b.authors,
                            year: b.year,
                            venue: b.venue,
                            source: b.source as SearchSource,
                            abstract: b.abstract,
                            pdfUrl: b.pdfUrl,
                            landingUrl: b.landingUrl,
                            doi: b.doi,
                            citations: b.citations,
                            openAccess: Boolean(b.pdfUrl),
                          }))
                        )
                      }
                      className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                    >
                      {buildingMatrix ? (
                        <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Table2 aria-hidden="true" className="h-3.5 w-3.5" />
                      )}
                      <span>Bandingkan ({Math.min(5, filteredBookmarks.length)})</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowBibChecker(true)}
                    className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink-strong hover:bg-elevated hover:text-heading"
                  >
                    <Check aria-hidden="true" className="h-3.5 w-3.5 text-accent-soft" />
                    <span>Rapikan Daftar Pustaka</span>
                  </button>

                  <button
                    type="button"
                    disabled={importingRefs}
                    title="Masukkan koleksi referensi dari aplikasi Zotero atau Mendeley (.bib / .ris)"
                    onClick={() => refImportInputRef.current?.click()}
                    className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink-strong hover:bg-elevated hover:text-heading disabled:opacity-60"
                  >
                    {importingRefs ? (
                      <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-accent-soft" />
                    ) : (
                      <Upload aria-hidden="true" className="h-3.5 w-3.5 text-ink-secondary" />
                    )}
                    <span>Impor (.bib / .ris)</span>
                  </button>

                  <div className="relative">
                    <button
                      type="button"
                      aria-expanded={showExportMenu}
                      onClick={() => setShowExportMenu((v) => !v)}
                      className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink-strong hover:bg-elevated hover:text-heading"
                    >
                      <FileDown aria-hidden="true" className="h-3.5 w-3.5 text-ink-secondary" />
                      <span>Unduh Semua</span>
                      <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 text-ink-muted" />
                    </button>

                    {showExportMenu && (
                      <div className="animate-panel-open absolute left-0 top-full z-20 mt-1.5 w-64 rounded-xl border border-line-strong bg-surface p-1.5 shadow-floating sm:left-auto sm:right-0">
                        <button
                          type="button"
                          disabled={exportingBibDocx}
                          onClick={() => {
                            setShowExportMenu(false);
                            void handleBulkExport("docx");
                          }}
                          className="flex min-h-[36px] w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-ink-strong hover:bg-elevated hover:text-heading disabled:opacity-60"
                        >
                          <FileText aria-hidden="true" className="h-3.5 w-3.5 text-accent-soft" />
                          <span>Daftar Pustaka Word (.docx)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowExportMenu(false);
                            void handleBulkExport("bib");
                          }}
                          className="flex min-h-[36px] w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-ink-strong hover:bg-elevated hover:text-heading"
                        >
                          <FileDown aria-hidden="true" className="h-3.5 w-3.5 text-ink-secondary" />
                          <span>Format BibTeX (.bib)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowExportMenu(false);
                            void handleBulkExport("ris");
                          }}
                          className="flex min-h-[36px] w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-ink-strong hover:bg-elevated hover:text-heading"
                        >
                          <FileDown aria-hidden="true" className="h-3.5 w-3.5 text-ink-secondary" />
                          <span>Format Mendeley / Zotero (.ris)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const text = filteredBookmarks
                              .map((b, idx) => {
                                const p: JournalPaper = {
                                  paperKey: b.paperKey,
                                  title: b.title,
                                  authors: b.authors,
                                  year: b.year,
                                  venue: b.venue,
                                  source: b.source as SearchSource,
                                  abstract: b.abstract,
                                  pdfUrl: b.pdfUrl,
                                  landingUrl: b.landingUrl,
                                  doi: b.doi,
                                  citations: b.citations,
                                  openAccess: Boolean(b.pdfUrl),
                                };
                                return `${idx + 1}. ${formatCitation(p, "apa")}`;
                              })
                              .join("\n\n");
                            void navigator.clipboard
                              .writeText(text)
                              .then(() => {
                                setCopiedAllApa(true);
                                setTimeout(() => {
                                  setCopiedAllApa(false);
                                  setShowExportMenu(false);
                                }, 1400);
                              })
                              .catch(() => {});
                          }}
                          className="flex min-h-[36px] w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-ink-strong hover:bg-elevated hover:text-heading"
                        >
                          {copiedAllApa ? (
                            <>
                              <Check aria-hidden="true" className="h-3.5 w-3.5 text-ok" />
                              <span className="text-ok">Semua kutipan tersalin</span>
                            </>
                          ) : (
                            <>
                              <Copy aria-hidden="true" className="h-3.5 w-3.5 text-ink-secondary" />
                              <span>Salin Semua Kutipan (APA)</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {bookmarks.length === 0 ? (
                <div className="rounded-xl border border-line bg-surface p-8 text-center">
                  <p className="text-base font-semibold text-heading">
                    Belum ada artikel tersimpan
                  </p>
                  <p className="mt-1 text-sm text-ink-secondary">
                    Klik &ldquo;Simpan&rdquo; di hasil pencarian atau masukkan file referensi (.bib / .ris) dari Zotero atau Mendeley.
                  </p>
                  <button
                    type="button"
                    disabled={importingRefs}
                    title="Masukkan koleksi referensi dari Zotero atau Mendeley (.bib / .ris)"
                    onClick={() => refImportInputRef.current?.click()}
                    className="btn-tactile mt-4 inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-line-strong bg-elevated px-4 py-2 text-xs font-semibold text-heading hover:border-accent-soft/45 disabled:opacity-60"
                  >
                    {importingRefs ? (
                      <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-accent-soft" />
                    ) : (
                      <Upload aria-hidden="true" className="h-3.5 w-3.5 text-accent-soft" />
                    )}
                    Impor File (.bib / .ris)
                  </button>
                </div>
              ) : filteredBookmarks.length === 0 ? (
                <div className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-ink-secondary">
                  Tidak ada artikel tersimpan yang cocok dengan filter saat ini.
                </div>
              ) : (
                <div className="-mx-4 divide-y divide-line bg-surface px-4 sm:mx-0 sm:bg-transparent sm:px-0">
                  {filteredBookmarks.map((b) => {
                    const normalizedTier = b.tierLabel
                      ? (b.tierLabel
                          .toUpperCase()
                          .replace(/\s+/g, "") as JournalTier)
                      : null;
                    const mappedTier =
                      normalizedTier &&
                      TIER_PRIORITY_ORDER.includes(normalizedTier)
                        ? normalizedTier
                        : undefined;
                    const mappedPaper: JournalPaper = {
                      paperKey: b.paperKey,
                      title: b.title,
                      authors: b.authors,
                      year: b.year,
                      venue: b.venue,
                      source: b.source as SearchSource,
                      abstract: b.abstract,
                      pdfUrl: b.pdfUrl,
                      landingUrl: b.landingUrl,
                      doi: b.doi,
                      citations: b.citations,
                      openAccess: Boolean(b.pdfUrl),
                      journalMetrics: b.tierLabel
                        ? {
                            primaryTier: mappedTier ?? "Q1",
                            tierLabel: b.tierLabel,
                            impactFactor: 0,
                            hIndex: 0,
                            issn: null,
                          }
                        : undefined,
                    };
                    return (
                      <PaperCard
                        key={b.id}
                        paper={mappedPaper}
                        isBookmarked={true}
                        onToggleBookmark={handleToggleBookmark}
                        onDownloadPdf={handleDownloadPdf}
                        onOpenReader={(p, autoTranslate = false) =>
                          setReaderState({ paper: p, autoTranslate })
                        }
                        onConvertWord={handleConvertWord}
                        downloadingPdfKey={downloadingPdfKey}
                        convertingKey={convertingKey}
                        selectedForMatrix={Boolean(
                          selectedPapersMap[b.paperKey]
                        )}
                        onToggleSelectMatrix={handleToggleSelectMatrix}
                        onOpenNetwork={(p) =>
                                    setNetworkState({
                                      paper: p,
                                      trail: [p],
                                      activeTab: "citing",
                                    })
                                  }
                        onOpenGuide={openGuide}
                        bookmarkId={b.id}
                        projectId={b.projectId}
                        note={b.note}
                        onCreateProjectQuick={handleCreateProjectQuick}
                        projects={projects}
                        onUpdateBookmarkMeta={handleUpdateBookmarkMeta}
                      />
                    );
                  })}
                </div>
              )}
              </div>

              {/* Right Sticky Guide Rail for Saved Papers (xl+) */}
              <aside className="hidden border-l border-line pl-6 text-xs 2xl:sticky 2xl:top-[76px] 2xl:block">
                <h3 className="text-xs font-semibold text-heading">
                  Catatan pengelolaan
                </h3>
                <dl className="mt-3 space-y-3 leading-relaxed text-ink-secondary">
                  <div>
                    <dt className="font-semibold text-heading">
                      Impor .bib / .ris
                    </dt>
                    <dd className="mt-0.5">
                      Memindahkan koleksi bacaan dari Zotero atau Mendeley ke
                      SmartSari.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-heading">
                      Rapikan Daftar Pustaka
                    </dt>
                    <dd className="mt-0.5">
                      Mengecek data penulis, tahun, dan tautan sumber yang masih kosong
                      sebelum diunduh ke Word.
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-heading">
                      Bandingkan
                    </dt>
                    <dd className="mt-0.5">
                      Menyusun hingga 5 artikel menjadi satu tabel perbandingan
                      metode dan hasil.
                    </dd>
                  </div>
                </dl>
                <button
                  type="button"
                  onClick={() => openGuide("BibTeX")}
                  className="mt-3 text-xs font-semibold text-accent-soft hover:underline"
                >
                  Buka kamus istilah
                </button>
              </aside>
            </section>
          )}

          {activeTab === "conversions" && (
            <section className="mx-auto max-w-5xl">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 md:border-b md:border-line md:pb-3">
                <h1 className="sr-only md:not-sr-only md:text-xl md:font-semibold md:text-heading">
                  File Word Tersimpan ({conversions.length})
                </h1>
                {conversions.length > 0 && (
                  <div className="relative w-full sm:w-64">
                    <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                    <input
                      type="search"
                      aria-label="Cari file Word tersimpan"
                      value={conversionsFilter}
                      onChange={(e) => setConversionsFilter(e.target.value)}
                      placeholder="Cari file Word..."
                      className="min-h-[44px] w-full rounded-lg border border-line-strong bg-surface py-1.5 pl-8 pr-3 text-base text-ink placeholder:text-ink-muted focus:border-accent sm:min-h-[36px] sm:text-xs"
                    />
                  </div>
                )}
              </div>

              {conversions.length === 0 ? (
                <div className="rounded-xl border border-line bg-surface p-8 text-center">
                  <p className="text-base font-semibold text-heading">
                    Belum ada file Word tersimpan
                  </p>
                  <p className="mt-1 text-sm text-ink-secondary">
                    Pilih salah satu artikel lalu klik &ldquo;Unduh / Word&rdquo; untuk membuat dokumen Microsoft Word.
                  </p>
                  <button
                    type="button"
                    onClick={resetToHome}
                    className="btn-tactile mt-4 inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
                  >
                    <Search aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Cari Artikel</span>
                  </button>
                </div>
              ) : filteredConversions.length === 0 ? (
                <div className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-ink-secondary">
                  Tidak ada file Word yang cocok dengan &ldquo;{conversionsFilter}&rdquo;.
                </div>
              ) : (
                <div className="grid gap-3 lg:grid-cols-2">
                  {filteredConversions.map((conv) => (
                    <div
                      key={conv.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-line bg-surface p-4"
                    >
                      <div className="min-w-0">
                        <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
                          <span className="rounded-md bg-accent/10 px-2 py-0.5 font-medium text-accent-soft">
                            {MODE_BADGE[conv.mode] || conv.mode}
                          </span>
                          {conv.year && (
                            <span className="tabular-nums text-ink-muted">
                              {conv.year}
                            </span>
                          )}
                        </div>
                        <h2 className="text-[16px] font-semibold leading-snug text-heading">
                          {conv.title}
                        </h2>
                      </div>

                      <div className="flex shrink-0 items-center justify-end gap-2 pt-1">
                        <a
                          href={`/api/conversions/${conv.id}/download`}
                          className="btn-tactile inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
                        >
                          <FileDown aria-hidden="true" className="h-3.5 w-3.5" />
                          Unduh Word (.docx)
                        </a>
                        <button
                          type="button"
                          aria-label="Hapus file Word"
                          onClick={() => void handleDeleteConversion(conv.id)}
                          className="inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-line-strong text-ink-muted hover:border-danger/40 hover:text-danger"
                        >
                          <Trash2 aria-hidden="true" className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === "history" && (
            <section className="mx-auto max-w-4xl">
              <div className="mb-4 flex items-center justify-between md:border-b md:border-line md:pb-3">
                <h1 className="sr-only md:not-sr-only md:text-xl md:font-semibold md:text-heading">
                  Riwayat Pencarian
                </h1>
                <span className="hidden text-sm tabular-nums text-ink-muted md:inline">
                  {history.length} pencarian
                </span>
              </div>

              {history.length > 0 && (
                <div className="mb-3 space-y-2.5">
                  <div className="relative">
                    <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                    <input
                      type="search"
                      aria-label="Cari riwayat pencarian"
                      value={historyFilter}
                      onChange={(e) => setHistoryFilter(e.target.value)}
                      placeholder="Cari riwayat pencarian…"
                      className="min-h-[44px] w-full rounded-lg border border-line-strong bg-surface py-2 pl-10 pr-3 text-base text-ink placeholder:text-ink-muted focus:border-accent sm:min-h-[40px] sm:text-sm"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-ink-secondary">
                    <span className="tabular-nums">
                      {filteredHistory.length} riwayat tersimpan
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (!confirmClearHistory) {
                          setConfirmClearHistory(true);
                          return;
                        }
                        setConfirmClearHistory(false);
                        void handleClearHistory();
                      }}
                      className="inline-flex min-h-[44px] sm:min-h-[32px] items-center font-medium text-danger hover:underline"
                    >
                      {confirmClearHistory
                        ? "Klik lagi untuk hapus semua"
                        : "Hapus semua"}
                    </button>
                  </div>
                </div>
              )}

              {history.length === 0 ? (
                <div className="rounded-xl border border-line bg-surface p-8 text-center">
                  <p className="text-base font-semibold text-heading">
                    Belum ada riwayat pencarian
                  </p>
                  <p className="mt-1 text-sm text-ink-secondary">
                    Pencarian yang Anda jalankan akan tersimpan otomatis di sini agar mudah diulang.
                  </p>
                  <button
                    type="button"
                    onClick={resetToHome}
                    className="btn-tactile mt-4 inline-flex min-h-[44px] sm:min-h-[38px] items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
                  >
                    <Search aria-hidden="true" className="h-3.5 w-3.5" />
                    <span>Mulai Cari Jurnal</span>
                  </button>
                </div>
              ) : filteredHistory.length === 0 ? (
                <div className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-ink-secondary">
                  Tidak ada riwayat yang cocok dengan &ldquo;{historyFilter}&rdquo;.
                </div>
              ) : (
                <div className="space-y-5">
                  {groupedHistory.map((group) => (
                    <div key={group.id}>
                      <h2 className="mb-2 text-xs font-semibold text-ink-secondary">
                        {group.label}
                      </h2>
                      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface md:rounded-none md:border-x-0 md:bg-transparent">
                        {group.items.map((item) => (
                          <li
                            key={item.id}
                            className="flex items-center justify-between gap-3 px-4 py-3 md:px-0"
                          >
                            <button
                              type="button"
                              onClick={() => void runSearch(item.query)}
                              className="min-w-0 flex-1 text-left transition-colors hover:text-accent-soft"
                            >
                              <p className="line-clamp-2 text-[15px] font-medium leading-snug text-heading">
                                {item.query}
                              </p>
                              <p className="mt-0.5 text-[13px] tabular-nums text-ink-secondary">
                                {formatRelativeTimeId(item.createdAt)}, {item.resultCount} artikel
                              </p>
                            </button>
                            <button
                              type="button"
                              aria-label={`Hapus riwayat ${item.query}`}
                              onClick={() => void handleDeleteHistoryItem(item.id)}
                              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-elevated hover:text-danger"
                            >
                              <X aria-hidden="true" className="h-4 w-4" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
          {activeTab === "guide" && (
            <GlossaryGuideView
              key={`${guideOpenCount}-${guideQuery}`}
              initialQuery={guideQuery}
              onStartSearch={resetToHome}
              onTryExampleQuery={(exampleQ) => {
                setActiveTab("search");
                void runSearch(exampleQ);
              }}
            />
          )}
        </main>

        <footer className="mx-auto mt-auto hidden w-full max-w-[1680px] flex-wrap items-center justify-between gap-3 border-t border-line px-4 pb-6 pt-4 text-xs text-ink-muted sm:px-6 lg:px-8 md:flex md:pb-5">
          <span>
            &copy; 2026{" "}
            <strong className="font-semibold text-ink-secondary">
              SmartSari by AirEvo
            </strong>
            . Seluruh hak cipta dilindungi.
          </span>
          <nav
            aria-label="Tautan hukum dan kontak"
            className="flex flex-wrap items-center gap-4"
          >
            <Link
              href="/ketentuan"
              className="transition-colors hover:text-accent-soft"
            >
              Ketentuan
            </Link>
            <Link
              href="/privasi"
              className="transition-colors hover:text-accent-soft"
            >
              Privasi
            </Link>
            <Link
              href="/lisensi"
              className="transition-colors hover:text-accent-soft"
            >
              Lisensi &amp; Atribusi
            </Link>
            <Link
              href="/kontak"
              className="transition-colors hover:text-accent-soft"
            >
              Kontak &amp; Bantuan
            </Link>
          </nav>
        </footer>
      </div>

      {/* Floating Scroll-to-Top Button */}
      {showScrollTop && (
        <button
          type="button"
          aria-label="Kembali ke atas"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className={`btn-tactile shadow-floating fixed bottom-[82px] right-3.5 z-20 h-11 w-11 items-center justify-center rounded-full border border-line-strong bg-surface text-heading hover:border-accent hover:text-accent-soft md:bottom-6 md:right-6 ${
            selectedMatrixList.length > 0 ? "hidden md:inline-flex" : "inline-flex"
          }`}
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        activeTab={activeTab}
        settingsOpen={settingsTab !== null}
        bookmarksCount={bookmarks.length}
        conversionsCount={conversions.length}
        onSelectTab={(nextTab) => {
          setSettingsTab(null);
          setActiveTab(nextTab);
        }}
        onOpenSettings={() => setSettingsTab("general")}
      />

      {/* Mobile Filter & Sort Bottom Sheet */}
      {showMobileFilterSheet && searchResult && (
        <MobileFilterSheet
          sort={sort}
          tierPreset={tierPreset}
          tierPresets={TIER_PRESETS}
          pdfOnly={pdfOnly}
          selectedSources={selectedSources}
          allSources={ALL_SOURCES}
          yearFrom={yearFrom}
          resultFilter={resultFilter}
          totalPapers={searchResult.papers.length}
          onChangeSort={(nextSort) => {
            setSort(nextSort);
            void runSearch(
              searchResult.query,
              undefined,
              undefined,
              1,
              false,
              false,
              nextSort
            );
          }}
          onChangeTier={(nextTier) => {
            setTierPreset(nextTier);
            void runSearch(
              searchResult.query,
              undefined,
              nextTier,
              1,
              false
            );
          }}
          onTogglePdfOnly={() => {
            const nextPdf = !pdfOnly;
            setPdfOnly(nextPdf);
            void runSearch(searchResult.query, nextPdf, undefined, 1, false);
          }}
          onToggleSource={toggleSource}
          onChangeYearFrom={(nextYear) => {
            setYearFrom(nextYear);
            void runSearch(
              searchResult.query,
              undefined,
              undefined,
              1,
              false,
              false,
              undefined,
              nextYear
            );
          }}
          onChangeResultFilter={setResultFilter}
          onOpenGuide={(term) => openGuide(term ?? "")}
          onResetFilters={() => {
            const allSrc: SearchSource[] = [
              "openalex",
              "europepmc",
              "crossref",
            ];
            setSort("relevance");
            setTierPreset("all");
            setPdfOnly(false);
            setYearFrom("");
            setSelectedSources(allSrc);
            setResultFilter("");
            void runSearch(
              searchResult.query,
              false,
              "all",
              1,
              false,
              false,
              "relevance",
              "",
              allSrc
            );
          }}
          onClose={() => setShowMobileFilterSheet(false)}
        />
      )}

      {/* Floating Literature Matrix Selection Bar */}
      {!isLanding &&
        (activeTab === "search" || activeTab === "bookmarks") &&
        selectedMatrixList.length > 0 && (
        <div
          className="animate-panel-open shadow-floating fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex items-center justify-between gap-2.5 rounded-xl border border-accent/40 bg-surface px-3.5 py-2 text-xs text-ink sm:inset-x-auto sm:justify-start sm:gap-3 sm:px-4 md:bottom-6 md:left-1/2 md:-translate-x-1/2"
        >
          <span className="whitespace-nowrap font-medium">
            <strong className="tabular-nums text-accent-soft">
              {selectedMatrixList.length}
            </strong>{" "}
            jurnal dipilih
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={selectedMatrixList.length < 2 || buildingMatrix}
              onClick={() => void handleBuildMatrix()}
              className="btn-tactile inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-3.5 py-1.5 font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
            >
              {buildingMatrix ? (
                <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Table2 aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              <span className="whitespace-nowrap">
                {buildingMatrix
                  ? "Menyusun..."
                  : selectedMatrixList.length < 2
                    ? "Pilih min. 2"
                    : "Buat Tabel Perbandingan"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedPapersMap({})}
              aria-label="Bersihkan pilihan perbandingan"
              className="inline-flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-ink-secondary hover:bg-elevated hover:text-heading"
            >
              <X aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Citation Network & Snowballing Modal */}
      {networkState && (
        <CitationNetworkModal
          key={networkState.paper.paperKey}
          initialPaper={networkState.paper}
          initialTrail={networkState.trail}
          initialTab={networkState.activeTab}
          bookmarkedKeys={new Set(bookmarkedMap.keys())}
          onStateChange={handleNetworkStateChange}
          onClose={() => setNetworkState(null)}
          onToggleBookmark={handleToggleBookmark}
          onOpenReader={(p, autoTranslate = false) =>
            setReaderState({ paper: p, autoTranslate })
          }
          onBuildMatrix={async (papers) => {
            await handleBuildMatrix(papers);
          }}
        />
      )}

      {/* In-App PDF Reader & Universal Auto-Translate + Tanya Modal (stacked above CitationNetworkModal) */}
      {readerState && (
        <PdfReaderModal
          key={readerState.paper.paperKey}
          paper={readerState.paper}
          initialTranslate={readerState.autoTranslate}
          initialDesktopView={readerState.desktopView}
          initialMobileTab={readerState.mobileTab}
          onViewChange={handleReaderViewChange}
          onClose={() => setReaderState(null)}
          onDownloadPdf={handleDownloadPdf}
          onDownloadTranslatedDocx={(p) =>
            handleConvertWord(p, "translate_id")
          }
        />
      )}

      {/* Bibliography Checker Modal */}
      {showBibChecker && filteredBookmarks.length > 0 && (
        <BibliographyCheckerModal
          papers={filteredBookmarks.map((b) => ({
            paperKey: b.paperKey,
            title: b.title,
            authors: b.authors,
            year: b.year,
            venue: b.venue,
            source: b.source as SearchSource,
            abstract: b.abstract,
            pdfUrl: b.pdfUrl,
            landingUrl: b.landingUrl,
            doi: b.doi,
            citations: b.citations,
            openAccess: Boolean(b.pdfUrl),
          }))}
          projectTitle={
            selectedProjectId
              ? projects.find((p) => p.id === selectedProjectId)?.name
              : undefined
          }
          onClose={() => setShowBibChecker(false)}
        />
      )}

      {/* AI Literature Matrix Modal */}
      {matrixResult && (
        <LiteratureMatrixModal
          matrix={matrixResult}
          defaultTopic={searchResult?.query}
          onClose={() => {
            setMatrixResult(null);
            setActiveMatrixKey(null);
          }}
        />
      )}

      {/* Cross-Device Account & Sync Modal */}
      {showAuthModal && (
        <AuthModal
          onClose={() => setShowAuthModal(false)}
          onSuccess={(user) => {
            setAuthUser(user);
            setShowAuthModal(false);
            setNotice({
              type: "success",
              message: `Masuk sebagai ${user.name}. Ruang riset Anda tersinkronisasi.`,
            });
            void reloadWorkspaceData();
          }}
        />
      )}

      {/* Unified Settings, Theme, Quota & Account Modal */}
      {settingsTab !== null && (
        <SettingsModal
          user={authUser}
          initialTab={settingsTab}
          quotaStatus={quotaStatus}
          onRefreshQuota={refreshQuota}
          searchPrefs={searchPrefs}
          onSearchPrefsChange={handleSearchPrefsChange}
          onOpenAuth={() => setShowAuthModal(true)}
          onOpenShortcuts={() => setShowShortcutsModal(true)}
          onOpenGuide={() => openGuide("")}
          onClearLocalCache={() => {
            clearAllLocalCache();
            setSearchSyncBadge(null);
            setNotice({
              type: "info",
              message:
                "Data sementara browser dibersihkan. Pencarian berikutnya mengambil data terbaru.",
            });
          }}
          onClose={() => setSettingsTab(null)}
          onProfileUpdated={(updated) => {
            setAuthUser(updated);
            setNotice({
              type: "success",
              message: `Profil diperbarui (${updated.name}).`,
            });
          }}
          onLogout={handleLogout}
          onLoggedOutAll={() => {
            setSettingsTab(null);
            clearAllLocalCache();
            setAuthUser(null);
            setSelectedProjectId(null);
            setBookmarks([]);
            setProjects([]);
            setHistory([]);
            setConversions([]);
            setNotice({
              type: "info",
              message: "Semua sesi di semua perangkat telah dikeluarkan.",
            });
            void reloadWorkspaceData();
          }}
          onAccountDeleted={() => {
            setSettingsTab(null);
            clearAllLocalCache();
            setAuthUser(null);
            setSelectedProjectId(null);
            setBookmarks([]);
            setProjects([]);
            setHistory([]);
            setConversions([]);
            setSearchResult(null);
            setSearchBrief(null);
            setMatrixResult(null);
            setReaderState(null);
            setNetworkState(null);
            setSelectedPapersMap({});
            setNotice({
              type: "info",
              message: "Akun dan seluruh data Anda telah dihapus permanen.",
            });
            void reloadWorkspaceData();
          }}
        />
      )}

      {/* Keyboard Shortcuts & Tips Modal */}
      {showShortcutsModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowShortcutsModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-black/65 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pintasan Keyboard & Tips SmartSari"
        >
          <div
            ref={shortcutsDialogRef}
            tabIndex={-1}
            className="animate-modal-in shadow-floating max-h-[90vh] w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-line-strong bg-surface p-6 text-ink"
          >
            <div className="mb-4 flex items-center justify-between gap-2 border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <HelpCircle aria-hidden="true" className="h-4 w-4 text-accent-soft" />
                <h2 className="text-lg font-semibold text-heading">
                  Pintasan &amp; Tips Riset
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowShortcutsModal(false)}
                aria-label="Tutup bantuan"
                className="inline-flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-ink-secondary hover:bg-elevated hover:text-heading"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                { key: "Ctrl+K / /", desc: "Fokus cepat ke bilah pencarian" },
                { key: "1–5", desc: "Pindah menu: Pencarian, Tersimpan, File Word, Riwayat, Panduan" },
                { key: "Ctrl+Enter", desc: "Simpan catatan riset di kartu tersimpan" },
                { key: "Esc", desc: "Tutup modal atau panel yang sedang terbuka" },
                { key: "?", desc: "Buka atau tutup jendela pintasan ini" },
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-3 py-2"
                >
                  <span className="text-ink-body">{item.desc}</span>
                  <kbd className="shrink-0 rounded border border-line-strong bg-elevated px-2 py-0.5 font-mono text-[11px] font-semibold text-accent-soft">
                    {item.key}
                  </kbd>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-xl border border-accent/25 bg-accent/8 p-3 text-xs leading-relaxed text-ink-strong">
              <strong className="text-heading">Tips:</strong> Tempel langsung
              kode <strong>DOI</strong> di pencarian, gunakan tombol{" "}
              <strong>Pilih 5 Teratas</strong> untuk membandingkan jurnal secara
              instan, atau buka menu <strong>Lainnya</strong> di kartu artikel untuk menelusuri artikel terkait.
            </div>

            <button
              type="button"
              onClick={() => {
                setShowShortcutsModal(false);
                openGuide("");
              }}
              className="btn-tactile mt-3 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-line-strong bg-canvas px-3 text-xs font-semibold text-accent-soft hover:border-accent"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Buka Panduan &amp; Kamus Istilah</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
