"use client";

import { useEffect, useState } from "react";
import { trackEvent } from "@/lib/ga";
import {
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  BookOpenText,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileDown,
  FileText,
  FolderOpen,
  GitBranch,
  HelpCircle,
  Languages,
  ListChecks,
  Loader2,
  MoreHorizontal,
  Plus,
  Quote,
  Share2,
  Square,
  StickyNote,
  Trash2,
} from "lucide-react";
import { formatCitation, type CitationFormat } from "@/lib/citation";
import { evaluateJournalSafety } from "@/lib/journal-safety";
import {
  getCachedAbstractTranslation,
  getCachedTakeaways,
  notifyQuotaUpdated,
  setCachedAbstractTranslation,
  setCachedTakeaways,
} from "@/lib/local-cache";
import type {
  ConversionMode,
  JournalPaper,
  PaperTakeaways,
  ResearchProjectRecord,
} from "@/lib/types";
import { getSafeHttpUrl } from "@/lib/url";

const SOURCE_LABELS: Record<string, string> = {
  openalex: "OpenAlex",
  europepmc: "Europe PMC",
  crossref: "Crossref",
};

const MODE_OPTIONS: Array<{
  value: ConversionMode;
  label: string;
  desc: string;
}> = [
  {
    value: "clean",
    label: "Teks Rapi Utuh",
    desc: "Susun ulang teks PDF asli ke dokumen Word (.docx) yang rapi.",
  },
  {
    value: "translate_id",
    label: "Terjemahan Indonesia",
    desc: "Terjemahkan seluruh isi jurnal ke bahasa Indonesia (.docx).",
  },
  {
    value: "summary_id",
    label: "Ringkasan Poin Penting",
    desc: "Ambil latar belakang, cara penelitian, hasil, dan kesimpulan (.docx).",
  },
];

interface PaperCardProps {
  paper: JournalPaper;
  isBookmarked: boolean;
  onToggleBookmark: (
    paper: JournalPaper,
    options?: { projectId?: string | null; forceSave?: boolean }
  ) => Promise<void>;
  onDownloadPdf: (paper: JournalPaper) => Promise<void>;
  onOpenReader: (paper: JournalPaper, autoTranslate?: boolean) => void;
  onConvertWord: (paper: JournalPaper, mode: ConversionMode) => Promise<void>;
  downloadingPdfKey: string | null;
  convertingKey: string | null;
  selectedForMatrix?: boolean;
  onToggleSelectMatrix?: (paper: JournalPaper) => void;
  onOpenNetwork?: (paper: JournalPaper) => void;
  onOpenGuide?: (term?: string) => void;
  bookmarkId?: string;
  projectId?: string | null;
  note?: string | null;
  projects?: ResearchProjectRecord[];
  onUpdateBookmarkMeta?: (
    bookmarkId: string,
    patch: { projectId?: string | null; note?: string | null }
  ) => Promise<void>;
  onCreateProjectQuick?: (
    name: string
  ) => Promise<ResearchProjectRecord | null>;
}

export function PaperCard({
  paper,
  isBookmarked,
  onToggleBookmark,
  onDownloadPdf,
  onOpenReader,
  onConvertWord,
  downloadingPdfKey,
  convertingKey,
  selectedForMatrix = false,
  onToggleSelectMatrix,
  onOpenNetwork,
  onOpenGuide,
  bookmarkId,
  projectId,
  note,
  projects,
  onUpdateBookmarkMeta,
  onCreateProjectQuick,
}: PaperCardProps) {
  const [expandedAbstract, setExpandedAbstract] = useState(false);
  const [showConvertPanel, setShowConvertPanel] = useState(false);
  const [showCitePanel, setShowCitePanel] = useState(false);
  const [showNotePanel, setShowNotePanel] = useState(false);
  const [showSavePanel, setShowSavePanel] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [quickProjectName, setQuickProjectName] = useState("");
  const [creatingQuickProject, setCreatingQuickProject] = useState(false);
  const [noteDraft, setNoteDraft] = useState(note || "");
  const [savingMeta, setSavingMeta] = useState(false);
  const [citeFormat, setCiteFormat] = useState<CitationFormat>("apa");
  const [copiedCite, setCopiedCite] = useState(false);
  const [selectedMode, setSelectedMode] = useState<ConversionMode>("clean");
  const [bookmarkPending, setBookmarkPending] = useState(false);

  const [translatingAbstract, setTranslatingAbstract] = useState(false);
  const [translatedAbstract, setTranslatedAbstract] = useState<{
    title: string;
    abstract: string;
  } | null>(null);
  const [abstractTranslateErr, setAbstractTranslateErr] = useState<
    string | null
  >(null);

  const [loadingTakeaways, setLoadingTakeaways] = useState(false);
  const [takeaways, setTakeaways] = useState<PaperTakeaways | null>(null);
  const [showTakeaways, setShowTakeaways] = useState(false);
  const [takeawaysErr, setTakeawaysErr] = useState<string | null>(null);

  const [copiedDoi, setCopiedDoi] = useState(false);
  const [copiedTitle, setCopiedTitle] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedTranslation, setCopiedTranslation] = useState(false);
  const [copiedTakeaways, setCopiedTakeaways] = useState(false);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const savedFmt = window.localStorage.getItem(
          "smartsari:v1:pref_cite_format"
        );
        if (savedFmt === "apa" || savedFmt === "ieee" || savedFmt === "bibtex") {
          setCiteFormat(savedFmt);
        }
      } catch {
        // Ignore storage errors
      }
      const cachedAbs = getCachedAbstractTranslation(paper.paperKey);
      if (cachedAbs) {
        setTranslatedAbstract(cachedAbs);
      }
      const cachedTak = getCachedTakeaways(paper.paperKey);
      if (cachedTak) {
        setTakeaways(cachedTak);
      }
    });
  }, [paper.paperKey]);

  const handleExtractTakeaways = async () => {
    if (!paper.abstract) return;
    if (takeaways) {
      setShowTakeaways((v) => !v);
      return;
    }
    const cached = getCachedTakeaways(paper.paperKey);
    if (cached) {
      setTakeaways(cached);
      setShowTakeaways(true);
      return;
    }
    setLoadingTakeaways(true);
    setTakeawaysErr(null);
    try {
      const res = await fetch("/api/ai/takeaways", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: paper.title,
          abstract: paper.abstract,
          venue: paper.venue,
          year: paper.year,
        }),
      });
      const data = (await res.json()) as {
        takeaways?: PaperTakeaways;
        error?: string;
      };
      if (!res.ok || !data.takeaways) {
        setTakeawaysErr(data.error || "Gagal meringkas poin penting.");
        return;
      }
      setTakeaways(data.takeaways);
      setCachedTakeaways(paper.paperKey, data.takeaways);
      setShowTakeaways(true);
    } catch {
      setTakeawaysErr("Gagal menghubungi layanan ringkasan.");
    } finally {
      setLoadingTakeaways(false);
      notifyQuotaUpdated();
    }
  };

  const isPdfLoading = downloadingPdfKey === paper.paperKey;
  const isConverting = convertingKey === paper.paperKey;

  const abstractText = paper.abstract || "";
  const isLongAbstract = abstractText.length > 260;
  const displayedAbstract =
    expandedAbstract || !isLongAbstract
      ? abstractText
      : `${abstractText.slice(0, 260).trimEnd()}...`;

  const handleSaveToTarget = async (targetProjectId: string | null) => {
    setBookmarkPending(true);
    try {
      await onToggleBookmark(paper, {
        projectId: targetProjectId,
        forceSave: true,
      });
      setShowSavePanel(false);
    } finally {
      setBookmarkPending(false);
    }
  };

  const handleRemoveBookmark = async () => {
    setBookmarkPending(true);
    try {
      await onToggleBookmark(paper);
      setShowSavePanel(false);
    } finally {
      setBookmarkPending(false);
    }
  };

  const handleQuickCreateAndSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateProjectQuick || !quickProjectName.trim() || creatingQuickProject) {
      return;
    }
    setCreatingQuickProject(true);
    try {
      const created = await onCreateProjectQuick(quickProjectName.trim());
      if (created) {
        setQuickProjectName("");
        await onToggleBookmark(paper, {
          projectId: created.id,
          forceSave: true,
        });
        setShowSavePanel(false);
      }
    } finally {
      setCreatingQuickProject(false);
    }
  };

  const activeProjectName =
    projectId && projects
      ? projects.find((p) => p.id === projectId)?.name ?? null
      : null;

  const handleCopyCitation = async () => {
    const text = formatCitation(paper, citeFormat);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCite(true);
      setTimeout(() => setCopiedCite(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleTranslateAbstract = async () => {
    if (!paper.abstract) return;
    const cached = getCachedAbstractTranslation(paper.paperKey);
    if (cached) {
      setTranslatedAbstract(cached);
      return;
    }
    setTranslatingAbstract(true);
    setAbstractTranslateErr(null);
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paperKey: paper.paperKey,
          title: paper.title,
          abstract: paper.abstract,
          language: paper.language,
          scope: "abstract",
        }),
      });
      const data = (await res.json()) as {
        translatedTitle?: string;
        translatedAbstract?: string;
        error?: string;
      };
      if (!res.ok || !data.translatedAbstract) {
        setAbstractTranslateErr(data.error || "Gagal menerjemahkan abstrak.");
        return;
      }
      const nextTranslation = {
        title: data.translatedTitle || paper.title,
        abstract: data.translatedAbstract,
      };
      setTranslatedAbstract(nextTranslation);
      setCachedAbstractTranslation(paper.paperKey, nextTranslation);
    } catch {
      setAbstractTranslateErr("Gagal menghubungi server terjemahan.");
    } finally {
      setTranslatingAbstract(false);
      notifyQuotaUpdated();
    }
  };

  const isBook = paper.contentType === "book";
  const isNovel = paper.bookKind === "novel";
  const hasReadableFile = Boolean(paper.pdfUrl || paper.textApiUrl);
  const tier = paper.journalMetrics?.primaryTier;
  const tierLabel = paper.journalMetrics?.tierLabel || null;
  const safety = evaluateJournalSafety(paper);
  const hasImpactMetrics = Boolean(
    paper.journalMetrics &&
      (paper.journalMetrics.impactFactor > 0 ||
        paper.journalMetrics.hIndex > 0)
  );

  const tierBadgeClass =
    tier === "Q1" || tier === "SINTA1"
      ? "bg-accent/12 text-accent-soft border border-accent/25"
      : tier === "Q2" || tier === "SINTA2"
        ? "bg-elevated text-ink-strong border border-line-strong"
        : "border border-line bg-elevated/70 text-ink-secondary";

  const authorLabel =
    paper.authors.length > 0
      ? paper.authors.length > 3
        ? `${paper.authors.slice(0, 3).join(", ")} dkk.`
        : paper.authors.slice(0, 3).join(", ")
      : null;

  return (
    <article className="py-5 transition-[background-color] duration-150 sm:rounded-xl sm:px-3 sm:hover:bg-elevated/45">
      {/* Layer 1: Top Signal Row */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
        {isBook ? (
          <span className="inline-flex items-center rounded-md border border-accent/25 bg-accent/12 px-2 py-0.5 text-[13px] font-semibold text-accent-soft">
            {isNovel
              ? hasReadableFile
                ? "Novel Gratis"
                : "Novel"
              : paper.bookKind === "book-chapter"
                ? "Bab Buku"
                : "Buku"}
          </span>
        ) : tierLabel ? (
          <button
            type="button"
            onClick={() => onOpenGuide?.(tier?.startsWith("SINTA") ? "SINTA" : "Q1")}
            title={
              tier?.startsWith("SINTA")
                ? `${paper.journalMetrics?.sintaVerified ? "Terverifikasi SINTA resmi" : "Perkiraan peringkat SINTA"}. Klik untuk membaca arti SINTA 1-6.`
                : `${tierLabel}: peringkat mutu jurnal internasional (Q1 tertinggi). Klik untuk penjelasan.`
            }
            className={`relative inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[13px] font-semibold transition-opacity after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[''] hover:opacity-85 sm:after:hidden ${tierBadgeClass}`}
          >
            <span>{tierLabel}</span>
            {tier?.startsWith("SINTA") && paper.journalMetrics?.sintaVerified && (
              <Check className="h-3 w-3 shrink-0" />
            )}
            <HelpCircle aria-hidden="true" className="h-3 w-3 shrink-0 opacity-65" />
          </button>
        ) : null}

        {paper.bookAccess === "borrow" ? (
          <a
            href={paper.landingUrl ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            title="Buku berhak cipta resmi, dipinjamkan legal oleh Internet Archive. Klik untuk meminjam gratis dengan akun Internet Archive."
            className="inline-flex min-h-[44px] items-center gap-1 font-medium text-accent-soft hover:underline sm:min-h-[24px]"
          >
            <BookOpenText aria-hidden="true" className="h-3 w-3" />
            Pinjam Digital
          </a>
        ) : paper.pdfUrl ? (
          <span
            title="File PDF lengkap tersedia gratis untuk dibaca dan diunduh"
            className="font-medium text-ok-soft"
          >
            PDF Gratis
          </span>
        ) : paper.textApiUrl ? (
          <span
            title="Naskah lengkap domain publik tersedia gratis untuk dibaca langsung di SmartSari"
            className="font-medium text-ok-soft"
          >
            Baca Gratis
          </span>
        ) : (
          <span
            title={
              isBook
                ? "Buku berhak cipta resmi, lihat info atau muat berkas pribadi Anda di pembaca"
                : "File PDF penuh berbayar di penerbit, namun ringkasannya bisa dibaca dan diterjemahkan"
            }
            className="text-ink-muted"
          >
            {isBook ? "Info Buku" : "Hanya Ringkasan"}
          </span>
        )}

        {hasImpactMetrics && paper.journalMetrics && (
          <span className="inline-flex items-center gap-2.5 tabular-nums text-[13px] text-ink-secondary">
            {paper.journalMetrics.impactFactor > 0 && (
              <button
                type="button"
                onClick={() => onOpenGuide?.("Impact Factor")}
                title="Impact Factor (IF): skor pengaruh jurnal (makin besar makin sering dikutip). Klik untuk penjelasan."
                className="relative underline decoration-dotted underline-offset-2 transition-colors after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[''] hover:text-accent-soft sm:after:hidden"
              >
                Pengaruh {paper.journalMetrics.impactFactor}
              </button>
            )}
            {paper.journalMetrics.hIndex > 0 && (
              <button
                type="button"
                onClick={() => onOpenGuide?.("H-index")}
                title="H-index: ukuran konsistensi pengaruh jurnal. Klik untuk penjelasan."
                className="relative underline decoration-dotted underline-offset-2 transition-colors after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[''] hover:text-accent-soft sm:after:hidden"
              >
                Indeks {paper.journalMetrics.hIndex}
              </button>
            )}
          </span>
        )}

        {safety.status === "caution" && (
          <button
            type="button"
            onClick={() => onOpenGuide?.("Peringatan")}
            title={`${safety.detail} Klik untuk penjelasan.`}
            className="relative inline-flex items-center gap-1 rounded-md border border-warn/40 bg-warn/10 px-2 py-0.5 text-[11px] font-medium text-warn-soft after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[''] hover:bg-warn/15 sm:after:hidden"
          >
            <AlertTriangle aria-hidden="true" className="h-3 w-3 shrink-0" />
            <span>{safety.label}</span>
          </button>
        )}
      </div>

      {/* Layer 2: Clickable Title & Clean Bibliographic Attribution */}
      <h3 className="mt-2">
        <button
          type="button"
          onClick={() => onOpenReader(paper, !paper.pdfUrl)}
          className="text-left text-[18px] font-semibold leading-[1.35] tracking-[-0.015em] text-heading hover:text-accent-soft sm:text-[18px]"
        >
          {translatedAbstract ? translatedAbstract.title : paper.title}
        </button>
      </h3>

      {(authorLabel || paper.venue || paper.year || paper.citations !== null) && (
        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 text-[14px] leading-relaxed text-ink-secondary">
          {authorLabel && (
            <span className="font-medium text-ink-strong">{authorLabel}</span>
          )}
          {paper.venue && <span className="italic">{paper.venue}</span>}
          {paper.year && <span className="tabular-nums">{paper.year}</span>}
          {paper.citations !== null && paper.citations >= 0 && (
            <span className="tabular-nums text-ink-muted">
              Dikutip {paper.citations.toLocaleString("id-ID")} kali
            </span>
          )}
          <span className="text-ink-muted">
            {SOURCE_LABELS[paper.source] || paper.source}
          </span>
        </p>
      )}

      {/* Layer 3: Readable Abstract + Inline Comprehension Controls */}
      {abstractText ? (
        <div className="mt-2.5 max-w-[68ch] text-[16px] leading-[1.65] text-ink-body">
          <p>
            {translatedAbstract ? translatedAbstract.abstract : displayedAbstract}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium sm:gap-x-4">
            {!translatedAbstract && isLongAbstract && (
              <button
                type="button"
                onClick={() => setExpandedAbstract((v) => !v)}
                className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-0.5 whitespace-nowrap text-accent-soft hover:underline"
              >
                {expandedAbstract ? (
                  <>
                    Ringkas <ChevronUp className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    Selengkapnya <ChevronDown className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              disabled={translatingAbstract}
              onClick={() =>
                translatedAbstract
                  ? setTranslatedAbstract(null)
                  : void handleTranslateAbstract()
              }
              className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 whitespace-nowrap text-ink-secondary transition-colors hover:text-accent-soft disabled:opacity-60"
            >
              {translatingAbstract ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-soft" />
              ) : (
                <Languages className="h-3.5 w-3.5" />
              )}
              {translatingAbstract ? (
                "Menerjemahkan..."
              ) : translatedAbstract ? (
                "Lihat bahasa asli"
              ) : (
                <span>
                  Terjemahkan
                  <span className="hidden sm:inline"> ke Indonesia</span>
                </span>
              )}
            </button>

            {translatedAbstract && (
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard
                    .writeText(
                      `${translatedAbstract.title}\n\n${translatedAbstract.abstract}`
                    )
                    .then(() => {
                      setCopiedTranslation(true);
                      setTimeout(() => setCopiedTranslation(false), 1800);
                    })
                    .catch(() => {});
                }}
                className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 whitespace-nowrap text-ink-secondary transition-colors hover:text-accent-soft"
              >
                {copiedTranslation ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-ok" />
                    <span className="text-ok">Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Salin terjemahan</span>
                  </>
                )}
              </button>
            )}

            {abstractText.length >= 20 && (
              <button
                type="button"
                disabled={loadingTakeaways}
                onClick={() => void handleExtractTakeaways()}
                className="inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1.5 whitespace-nowrap text-ink-secondary transition-colors hover:text-accent-soft disabled:opacity-60"
              >
                {loadingTakeaways ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-soft" />
                ) : (
                  <ListChecks className="h-3.5 w-3.5 text-accent-soft" />
                )}
                {loadingTakeaways
                  ? "Meringkas..."
                  : showTakeaways
                    ? "Tutup Poin"
                    : "Poin Penting"}
              </button>
            )}
          </div>

          {abstractTranslateErr && (
            <p className="mt-1 text-xs text-danger">{abstractTranslateErr}</p>
          )}
          {takeawaysErr && (
            <p className="mt-1 text-xs text-danger">{takeawaysErr}</p>
          )}

          {showTakeaways && takeaways && (
            <div className="animate-panel-open mt-3 rounded-xl border border-line-strong bg-surface p-3.5 text-[13px]">
              <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-line pb-2">
                <span className="font-semibold text-heading">
                  Poin Penting Artikel
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const text = [
                      `Masalah: ${takeaways.problem}`,
                      `Cara Penelitian: ${takeaways.method}`,
                      `Hasil Utama: ${takeaways.finding}`,
                      `Manfaat: ${takeaways.implication}`,
                    ].join("\n");
                    void navigator.clipboard
                      .writeText(text)
                      .then(() => {
                        setCopiedTakeaways(true);
                        setTimeout(() => setCopiedTakeaways(false), 1800);
                      })
                      .catch(() => {});
                  }}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-1 text-xs text-ink-secondary transition-colors hover:bg-elevated hover:text-heading"
                >
                  {copiedTakeaways ? (
                    <>
                      <Check className="h-3 w-3 text-ok" />
                      <span className="text-ok">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Salin poin</span>
                    </>
                  )}
                </button>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {[
                  { label: "Masalah", value: takeaways.problem },
                  { label: "Cara Penelitian", value: takeaways.method },
                  { label: "Hasil Utama", value: takeaways.finding },
                  { label: "Manfaat", value: takeaways.implication },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-lg bg-elevated/70 p-2.5"
                  >
                    <span className="mb-1 block text-[13px] font-semibold text-accent-soft">
                      {item.label}
                    </span>
                    <span className="leading-relaxed text-ink-strong">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="mt-2 text-[14px] italic text-ink-muted">
          Ringkasan isi belum tersedia dari penerbit.
        </p>
      )}

      {/* Layer 4: Clean 4-Action Bar + Progressive Disclosure Overflow */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        {hasReadableFile ? (
          <button
            type="button"
            onClick={() => onOpenReader(paper, false)}
            className="btn-tactile inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-4 text-[13px] font-semibold text-white hover:bg-accent-hover sm:min-h-[36px] sm:w-auto"
          >
            <BookOpenText className="h-3.5 w-3.5" />
            <span>
              {isNovel ? "Baca Novel" : isBook ? "Baca Buku" : "Baca Artikel"}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onOpenReader(paper, false)}
            className="btn-tactile inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-4 text-[13px] font-semibold text-white hover:bg-accent-hover sm:min-h-[36px] sm:w-auto"
          >
            <BookOpenText className="h-3.5 w-3.5" />
            <span>{isBook ? "Lihat Info Buku" : "Baca Abstrak"}</span>
          </button>
        )}

        <button
          type="button"
          disabled={bookmarkPending}
          onClick={() => {
            setShowSavePanel((v) => !v);
            setShowConvertPanel(false);
            setShowCitePanel(false);
            setShowNotePanel(false);
            setShowMoreMenu(false);
          }}
          className={`btn-tactile inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-[13px] font-medium sm:min-h-[36px] sm:w-auto ${
            isBookmarked || showSavePanel
              ? "border-accent/40 bg-accent/10 text-accent-soft"
              : "border-line-strong bg-surface text-ink-strong hover:bg-elevated hover:text-heading"
          }`}
        >
          {bookmarkPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : isBookmarked ? (
            <BookmarkCheck className="h-3.5 w-3.5" />
          ) : (
            <Bookmark className="h-3.5 w-3.5" />
          )}
          <span>
            {isBookmarked
              ? activeProjectName
                ? `Tersimpan (${activeProjectName.length > 12 ? `${activeProjectName.slice(0, 12)}…` : activeProjectName})`
                : "Tersimpan"
              : "Simpan"}
          </span>
        </button>

        <button
          type="button"
          aria-label="Aksi lainnya"
          aria-expanded={showMoreMenu}
          onClick={() => setShowMoreMenu((v) => !v)}
          className={`btn-tactile col-span-2 inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-[13px] font-medium sm:col-span-1 sm:min-h-[36px] sm:w-auto ${
            showMoreMenu || selectedForMatrix
              ? "border-accent/40 bg-accent/10 text-accent-soft"
              : "border-line-strong bg-surface text-ink-secondary hover:bg-elevated hover:text-heading"
          }`}
        >
          <MoreHorizontal className="h-4 w-4" />
          <span>
            Lainnya<span className="hidden sm:inline">: Kutipan, Word, Bandingkan</span>
          </span>
        </button>
      </div>

      {/* Progressive Secondary Actions Tray */}
      {showMoreMenu && (
        <div className="animate-panel-open mt-2.5 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-elevated/70 p-2.5 text-xs">
          <button
            type="button"
            onClick={() => {
              setShowMoreMenu(false);
              setShowCitePanel((v) => !v);
              setShowConvertPanel(false);
              setShowNotePanel(false);
              setShowSavePanel(false);
            }}
            className={`btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 font-medium ${
              showCitePanel
                ? "border-accent bg-accent/12 text-accent-soft"
                : "border-line-strong bg-surface text-ink-strong hover:border-line-hover hover:text-heading"
            }`}
          >
            <Quote className="h-3.5 w-3.5 text-accent-soft" />
            <span>Kutipan</span>
          </button>

          <button
            type="button"
            disabled={isConverting || isPdfLoading}
            onClick={() => {
              setShowMoreMenu(false);
              setShowConvertPanel((v) => !v);
              setShowCitePanel(false);
              setShowNotePanel(false);
              setShowSavePanel(false);
            }}
            className={`btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 font-medium disabled:opacity-60 ${
              showConvertPanel
                ? "border-accent bg-accent/12 text-accent-soft"
                : "border-line-strong bg-surface text-ink-strong hover:border-line-hover hover:text-heading"
            }`}
          >
            {isConverting || isPdfLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-soft" />
            ) : (
              <FileDown className="h-3.5 w-3.5 text-accent-soft" />
            )}
            <span>
              {isConverting
                ? "Memproses..."
                : isPdfLoading
                  ? "Mengunduh..."
                  : "Unduh / Word"}
            </span>
          </button>

          {onOpenNetwork && (
            <button
              type="button"
              onClick={() => {
                setShowMoreMenu(false);
                onOpenNetwork(paper);
              }}
              className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 font-medium text-ink-strong hover:border-line-hover hover:text-heading"
            >
              <GitBranch className="h-3.5 w-3.5 text-accent-soft" />
              <span>Artikel Terkait</span>
            </button>
          )}

          {onToggleSelectMatrix && (
            <button
              type="button"
              onClick={() => onToggleSelectMatrix(paper)}
              className={`btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 font-medium ${
                selectedForMatrix
                  ? "border-accent bg-accent/12 text-accent-soft"
                  : "border-line-strong bg-surface text-ink-strong hover:border-line-hover hover:text-heading"
              }`}
            >
              {selectedForMatrix ? (
                <CheckSquare className="h-3.5 w-3.5 text-accent-soft" />
              ) : (
                <Square className="h-3.5 w-3.5" />
              )}
              <span>{selectedForMatrix ? "Masuk Daftar Banding" : "Bandingkan"}</span>
            </button>
          )}

          {bookmarkId && onUpdateBookmarkMeta && (
            <button
              type="button"
              onClick={() => {
                setShowNotePanel((v) => !v);
                setShowConvertPanel(false);
                setShowCitePanel(false);
                setShowSavePanel(false);
                setShowMoreMenu(false);
              }}
              className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 font-medium text-ink-strong hover:border-line-hover hover:text-heading"
            >
              <StickyNote className="h-3.5 w-3.5 text-accent-soft" />
              <span>{note ? "Edit Folder & Catatan" : "Folder & Catatan"}</span>
            </button>
          )}

          {(() => {
            const shareUrl =
              paper.landingUrl ||
              paper.pdfUrl ||
              (paper.doi ? `https://doi.org/${paper.doi}` : "");
            if (!shareUrl) return null;
            const shareText = `${paper.title}${paper.year ? ` (${paper.year})` : ""}${
              paper.venue ? ` · ${paper.venue}` : ""
            }\n${shareUrl}\n\nDitemukan via SmartSari (smartsari.my.id)`;
            return (
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent("share_wa")}
                className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 font-medium text-ink-strong hover:border-line-hover hover:text-heading"
              >
                <Share2 className="h-3.5 w-3.5 text-accent-soft" />
                <span>Bagikan via WhatsApp</span>
              </a>
            );
          })()}

          <button
            type="button"
            onClick={() => {
              const titleText = translatedAbstract ? translatedAbstract.title : paper.title;
              void navigator.clipboard
                .writeText(titleText)
                .then(() => {
                  setCopiedTitle(true);
                  setTimeout(() => setCopiedTitle(false), 1600);
                })
                .catch(() => {});
            }}
            className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 font-medium text-ink-secondary hover:border-line-hover hover:text-heading"
          >
            {copiedTitle ? (
              <>
                <Check className="h-3.5 w-3.5 text-ok" />
                <span className="text-ok">Judul tersalin</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Salin Judul</span>
              </>
            )}
          </button>

          {paper.doi && (
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard
                  .writeText(paper.doi!)
                  .then(() => {
                    setCopiedDoi(true);
                    setTimeout(() => setCopiedDoi(false), 1800);
                  })
                  .catch(() => {});
              }}
              className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 font-medium text-ink-secondary hover:border-line-hover hover:text-heading"
            >
              {copiedDoi ? (
                <>
                  <Check className="h-3.5 w-3.5 text-ok" />
                  <span className="text-ok">Tautan tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin Tautan Artikel</span>
                </>
              )}
            </button>
          )}

          {(paper.doi || getSafeHttpUrl(paper.landingUrl)) && (
            <button
              type="button"
              onClick={() => {
                const link = paper.doi
                  ? `https://doi.org/${paper.doi}`
                  : getSafeHttpUrl(paper.landingUrl);
                if (!link) return;
                void navigator.clipboard
                  .writeText(link)
                  .then(() => {
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 1800);
                  })
                  .catch(() => {});
              }}
              className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 font-medium text-ink-secondary hover:border-line-hover hover:text-heading"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5 text-ok" />
                  <span className="text-ok">Link tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin Link</span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* Inline Direct Save to Library / Research Project Picker */}
      {showSavePanel && (
        <div className="animate-panel-open mt-3 space-y-3 rounded-xl border border-line-strong bg-elevated/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-heading">
              Simpan ke Koleksi
            </span>
            {isBookmarked && (
              <button
                type="button"
                disabled={bookmarkPending}
                onClick={() => void handleRemoveBookmark()}
                className="inline-flex min-h-[32px] items-center gap-1 whitespace-nowrap rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-1 text-[11px] font-medium text-danger transition-colors hover:bg-danger/20 disabled:opacity-60"
              >
                <Trash2 className="h-3 w-3" />
                Hapus dari Tersimpan
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={bookmarkPending}
              onClick={() => void handleSaveToTarget(null)}
              className={`btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 ${
                isBookmarked && !projectId
                  ? "border-accent bg-accent/12 text-accent-soft"
                  : "border-line-strong bg-surface text-ink-strong hover:border-accent-soft hover:text-heading"
              }`}
            >
              {isBookmarked && !projectId ? (
                <Check className="h-3.5 w-3.5 text-accent-soft" />
              ) : (
                <Bookmark className="h-3.5 w-3.5 text-ink-secondary" />
              )}
              <span>Tersimpan (Umum)</span>
            </button>

            {(projects ?? []).map((p) => {
              const isCurrent = isBookmarked && projectId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={bookmarkPending}
                  onClick={() => void handleSaveToTarget(p.id)}
                  className={`btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 ${
                    isCurrent
                      ? "border-accent bg-accent/12 text-accent-soft"
                      : "border-line-strong bg-surface text-ink-strong hover:border-accent-soft hover:text-heading"
                  }`}
                >
                  {isCurrent ? (
                    <Check className="h-3.5 w-3.5 text-accent-soft" />
                  ) : (
                    <FolderOpen className="h-3.5 w-3.5 text-accent-soft" />
                  )}
                  <span>{p.name}</span>
                </button>
              );
            })}
          </div>

          {onCreateProjectQuick && (
            <form
              onSubmit={(e) => void handleQuickCreateAndSave(e)}
              className="flex flex-wrap items-center gap-2 border-t border-line pt-2.5"
            >
              <input
                type="text"
                aria-label="Nama folder koleksi baru"
                value={quickProjectName}
                onChange={(e) => setQuickProjectName(e.target.value)}
                placeholder="Buat folder baru (mis. Skripsi Bab 2)..."
                maxLength={80}
                className="min-h-[44px] sm:min-h-[36px] min-w-[180px] flex-1 rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent-soft"
              />
              <button
                type="submit"
                disabled={
                  creatingQuickProject ||
                  bookmarkPending ||
                  !quickProjectName.trim()
                }
                className="btn-tactile inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
              >
                {creatingQuickProject ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span>Buat &amp; Simpan</span>
              </button>
            </form>
          )}
        </div>
      )}

      {/* Inline 1-Click Citation Panel */}
      {showCitePanel && (
        <div className="animate-panel-open mt-3 rounded-xl border border-line-strong bg-elevated/60 p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
            <span>Salin format daftar pustaka siap tempel untuk tugas atau skripsi.</span>
            {onOpenGuide && (
              <button
                type="button"
                onClick={() => onOpenGuide("APA")}
                className="font-medium text-accent-soft hover:underline"
              >
                Lihat penjelasan gaya kutipan
              </button>
            )}
          </div>
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: "apa", label: "APA 7" },
                  { id: "ieee", label: "IEEE" },
                  { id: "bibtex", label: "BibTeX" },
                ] as const
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => {
                    setCiteFormat(fmt.id);
                    setCopiedCite(false);
                    try {
                      window.localStorage.setItem(
                        "smartsari:v1:pref_cite_format",
                        fmt.id
                      );
                    } catch {
                      // Ignore storage errors
                    }
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    citeFormat === fmt.id
                      ? "bg-accent text-white"
                      : "bg-surface text-ink-secondary hover:text-heading"
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void handleCopyCitation()}
              className="btn-tactile inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap rounded-md border border-line-strong bg-surface px-3 py-1 text-xs font-semibold text-ink hover:border-accent"
            >
              {copiedCite ? (
                <>
                  <Check className="h-3.5 w-3.5 text-ok" />
                  <span className="text-ok">Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin Kutipan</span>
                </>
              )}
            </button>
          </div>

          <pre className="whitespace-pre-wrap break-words rounded-lg border border-line bg-surface p-3 font-mono text-[11px] leading-relaxed text-ink-body">
            {formatCitation(paper, citeFormat)}
          </pre>
        </div>
      )}

      {/* Unified Download & Word Export Panel */}
      {showConvertPanel && (
        <div className="animate-panel-open mt-3 rounded-xl border border-line-strong bg-elevated/60 p-4">
          <div className="mb-3 flex flex-wrap items-center gap-2 border-b border-line pb-3">
            {paper.pdfUrl && (
              <button
                type="button"
                disabled={isPdfLoading}
                onClick={() => void onDownloadPdf(paper)}
                className="btn-tactile inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 py-1 text-xs font-medium text-ink-strong hover:border-accent hover:text-heading disabled:opacity-60"
              >
                {isPdfLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-soft" />
                ) : (
                  <FileDown className="h-3.5 w-3.5 text-accent-soft" />
                )}
                <span>{isPdfLoading ? "Mengunduh..." : "Unduh PDF Asli"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenReader(paper, true)}
              className="btn-tactile inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-accent/35 bg-accent/10 px-3 py-1 text-xs font-medium text-accent-soft hover:border-accent hover:bg-accent/15"
            >
              <Languages className="h-3.5 w-3.5" />
              <span>Baca Terjemahan Lengkap</span>
            </button>

            {getSafeHttpUrl(paper.landingUrl) && (
              <a
                href={getSafeHttpUrl(paper.landingUrl)!}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-tactile inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 py-1 text-xs font-medium text-ink-secondary hover:text-heading sm:ml-auto"
              >
                <span>Buka Web Penerbit</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-ink">
              Ubah ke Dokumen Word (.docx)
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            {MODE_OPTIONS.map((opt) => {
              const active = selectedMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSelectedMode(opt.value)}
                  className={`rounded-lg border p-2.5 text-left transition-colors duration-150 ${
                    active
                      ? "border-accent bg-surface"
                      : "border-line bg-surface/60 hover:border-line-strong"
                  }`}
                >
                  <div className="text-xs font-semibold text-ink">
                    {opt.label}
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-ink-secondary">
                    {opt.desc}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-ink-secondary">
              {paper.pdfUrl
                ? "Isi PDF dibaca otomatis lalu disusun menjadi file Microsoft Word (.docx)."
                : "File PDF lengkap tidak tersedia gratis; Word dibuat dari judul dan ringkasannya."}
            </p>
            <button
              type="button"
              disabled={isConverting}
              onClick={() => void onConvertWord(paper, selectedMode)}
              className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
            >
              {isConverting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
              {isConverting ? "Memproses..." : "Unduh Word (.docx)"}
            </button>
          </div>
        </div>
      )}

      {/* Inline Project & Note Panel (Saved Papers) */}
      {showNotePanel && bookmarkId && onUpdateBookmarkMeta && (
        <div className="animate-panel-open mt-3 space-y-3 rounded-xl border border-line-strong bg-elevated/60 p-4">
          {projects && projects.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary">
                <FolderOpen className="h-3.5 w-3.5 text-accent-soft" />
                Folder:
              </span>
              <select
                aria-label="Pilih folder koleksi"
                value={projectId || ""}
                onChange={(e) => {
                  const nextProjectId = e.target.value || null;
                  void onUpdateBookmarkMeta(bookmarkId, {
                    projectId: nextProjectId,
                  });
                }}
                className="min-h-[44px] sm:min-h-[32px] rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-xs text-ink focus:border-accent-soft"
              >
                <option value="">Tanpa Folder</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <textarea
              aria-label="Catatan riset untuk artikel ini"
              rows={2}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !savingMeta) {
                  e.preventDefault();
                  setSavingMeta(true);
                  void onUpdateBookmarkMeta(bookmarkId, {
                    note: noteDraft.trim() || null,
                  }).finally(() => setSavingMeta(false));
                }
              }}
              placeholder="Tulis catatan pribadi untuk artikel ini (poin penting, bagian kutipan, dll)..."
              className="w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-muted focus:border-accent-soft"
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-[11px] text-ink-muted">
                Ctrl+Enter untuk simpan
              </span>
              <button
                type="button"
                disabled={savingMeta}
                onClick={async () => {
                  setSavingMeta(true);
                  try {
                    await onUpdateBookmarkMeta(bookmarkId, {
                      note: noteDraft.trim() || null,
                    });
                  } finally {
                    setSavingMeta(false);
                  }
                }}
                className="btn-tactile inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
              >
                {savingMeta && <Loader2 className="h-3 w-3 animate-spin" />}
                Simpan Catatan
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
