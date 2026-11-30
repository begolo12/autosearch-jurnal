"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  BookOpenText,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Layers,
  LayoutGrid,
  Lightbulb,
  Loader2,
  Table2,
  X,
} from "lucide-react";
import { FootnoteLinkedText, jumpToAnchor } from "@/lib/footnote-links";
import { notifyQuotaUpdated } from "@/lib/local-cache";
import { useDialogA11y } from "@/lib/use-dialog-a11y";
import { useBodyScrollLock } from "@/lib/use-scroll-lock";
import type {
  CitationStyleOption,
  DiscussionComparisonResult,
  LiteratureMatrixResult,
  LiteratureReviewDraft,
} from "@/lib/types";

interface LiteratureMatrixModalProps {
  matrix: LiteratureMatrixResult;
  defaultTopic?: string;
  onClose: () => void;
}

function escapeCsv(val: string): string {
  const raw = val || "";
  const formulaSafe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const safe = formulaSafe.replace(/"/g, '""');
  return `"${safe}"`;
}

function renderParagraphs(text: string, rowTitles: string[]) {
  const blocks = (text || "")
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (blocks.length === 0) {
    return (
      <p className="text-[13.5px] leading-[1.7] text-ink-muted">
        Tidak ada ringkasan tersedia.
      </p>
    );
  }

  return (
    <div className="space-y-2.5">
      {blocks.map((paragraph, idx) => (
        <p key={idx} className="text-[13.5px] leading-[1.75] text-ink-strong">
          <FootnoteLinkedText
            text={paragraph}
            idPrefix="matrix-paper-"
            maxIndex={rowTitles.length}
            titles={rowTitles}
          />
        </p>
      ))}
    </div>
  );
}

export function LiteratureMatrixModal({
  matrix,
  defaultTopic,
  onClose,
}: LiteratureMatrixModalProps) {
  useBodyScrollLock(true);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogA11y(dialogRef, onClose);
  const [activeSection, setActiveSection] = useState<
    "matrix" | "draft" | "discussion"
  >("matrix");
  const [downloadingDocx, setDownloadingDocx] = useState(false);
  const [copiedSection, setCopiedSection] = useState<
    "synthesis" | "gaps" | "markdown" | "draft" | "bab4" | null
  >(null);
  const [viewMode, setViewMode] = useState<"table" | "cards">(() =>
    typeof window !== "undefined" && window.innerWidth < 768 ? "cards" : "table"
  );

  const [citationStyle, setCitationStyle] =
    useState<CitationStyleOption>("apa");
  const [draftTopic, setDraftTopic] = useState(defaultTopic || "");
  const [generatingDraft, setGeneratingDraft] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [draftResult, setDraftResult] = useState<LiteratureReviewDraft | null>(
    null
  );
  const [downloadingDraftDocx, setDownloadingDraftDocx] = useState(false);

  const [userFinding, setUserFinding] = useState("");
  const [loadingDiscussion, setLoadingDiscussion] = useState(false);
  const [discussionError, setDiscussionError] = useState<string | null>(null);
  const [discussionResult, setDiscussionResult] =
    useState<DiscussionComparisonResult | null>(null);

  const handleCopyText = async (
    section: "synthesis" | "gaps" | "markdown" | "draft" | "bab4",
    text: string
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSection(section);
      setTimeout(() => setCopiedSection(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleCopyMarkdown = () => {
    const cleanCell = (s: string) =>
      (s || "-").replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
    const lines = [
      "## Sintesis Lintas Jurnal",
      matrix.synthesis,
      "",
      "## Celah Penelitian (Research Gaps)",
      matrix.researchGaps,
      "",
      "## Tabel Perbandingan Jurnal",
      "| Jurnal | Penulis & Tahun | Tier | Tujuan | Metode | Sampel / Data | Temuan Utama | Keterbatasan |",
      "| --- | --- | --- | --- | --- | --- | --- | --- |",
      ...matrix.rows.map(
        (r) =>
          `| ${cleanCell(r.title)} | ${cleanCell(r.authorsYear)} | ${cleanCell(r.tier)} | ${cleanCell(r.objective)} | ${cleanCell(r.method)} | ${cleanCell(r.sample)} | ${cleanCell(r.findings)} | ${cleanCell(r.limitations)} |`
      ),
    ];
    void handleCopyText("markdown", lines.join("\n"));
  };

  const handleDownloadCsv = () => {
    const headers = [
      "Judul Jurnal",
      "Penulis & Tahun",
      "Tier",
      "Tujuan",
      "Metode",
      "Sampel / Data",
      "Temuan Utama",
      "Keterbatasan",
    ];
    const rows = matrix.rows.map((r) =>
      [
        r.title,
        r.authorsYear,
        r.tier,
        r.objective,
        r.method,
        r.sample,
        r.findings,
        r.limitations,
      ]
        .map(escapeCsv)
        .join(",")
    );
    const csv = `\uFEFF${headers.map(escapeCsv).join(",")}\n${rows.join("\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "matriks-literatur-smartsari.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadDocx = async () => {
    setDownloadingDocx(true);
    try {
      const res = await fetch("/api/ai/matrix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exportDocx: true, matrix }),
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "matriks-literatur-smartsari.docx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingDocx(false);
    }
  };

  const handleGenerateDraft = async () => {
    setGeneratingDraft(true);
    setDraftError(null);
    try {
      const res = await fetch("/api/ai/review-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matrix,
          topic: draftTopic.trim() || undefined,
          citationStyle,
        }),
      });
      const data = (await res.json()) as {
        draft?: LiteratureReviewDraft;
        error?: string;
      };
      if (!res.ok || !data.draft) {
        setDraftError(data.error || "Gagal menyusun Draft Bab 2.");
        return;
      }
      setDraftResult(data.draft);
      notifyQuotaUpdated();
    } catch {
      setDraftError("Gagal menghubungi server. Periksa koneksi Anda.");
    } finally {
      setGeneratingDraft(false);
    }
  };

  const handleDownloadDraftDocx = async () => {
    if (!draftResult) return;
    setDownloadingDraftDocx(true);
    try {
      const res = await fetch("/api/ai/review-draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exportDocx: true, draft: draftResult }),
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "draft-tinjauan-pustaka-smartsari.docx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingDraftDocx(false);
    }
  };

  const handleCopyDraft = () => {
    if (!draftResult) return;
    const refsBlock =
      draftResult.references.length > 0
        ? `\n\n## Daftar Pustaka\n${draftResult.references.join("\n")}`
        : "";
    void handleCopyText(
      "draft",
      `# ${draftResult.title}\n\n${draftResult.markdownContent}${refsBlock}`
    );
  };

  const handleGenerateDiscussion = async () => {
    setLoadingDiscussion(true);
    setDiscussionError(null);
    try {
      const res = await fetch("/api/ai/discussion-map", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matrix,
          userFinding: userFinding.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        comparison?: DiscussionComparisonResult;
        error?: string;
      };
      if (!res.ok || !data.comparison) {
        setDiscussionError(
          data.error || "Gagal memetakan persamaan & perbedaan temuan."
        );
        return;
      }
      setDiscussionResult(data.comparison);
      notifyQuotaUpdated();
    } catch {
      setDiscussionError("Gagal menghubungi server. Periksa koneksi Anda.");
    } finally {
      setLoadingDiscussion(false);
    }
  };

  const rowTitles = matrix.rows.map((r) => r.title);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-black/65 p-0 sm:p-2.5"
      role="dialog"
      aria-modal="true"
      aria-label="Tabel Perbandingan Jurnal"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="animate-modal-in flex h-[100dvh] w-full max-w-none flex-col overflow-hidden border-line-strong bg-surface text-ink shadow-2xl sm:h-[94vh] sm:rounded-2xl sm:border"
      >
        {/* Streamlined Header */}
        <header className="shrink-0 border-b border-line bg-surface px-4 py-3 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-soft ring-1 ring-accent/25">
                <Table2 className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="editorial-serif truncate text-base font-semibold tracking-tight text-heading sm:text-xl">
                  Tabel Perbandingan Jurnal
                </h2>
                <p className="truncate text-xs text-ink-secondary">
                  {matrix.rows.length} artikel dibandingkan · SmartSari by AirEvo
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Matriks Literatur"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-elevated text-ink-secondary transition-colors hover:border-line-hover hover:text-heading sm:h-9 sm:w-9"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div
              role="tablist"
              aria-label="Bagian Tabel Perbandingan"
              className="grid w-full grid-cols-3 rounded-lg border border-line-strong bg-canvas p-1 sm:inline-flex sm:w-auto"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === "matrix"}
                onClick={() => setActiveSection("matrix")}
                className={`inline-flex min-h-[34px] items-center justify-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium transition-colors sm:px-3 ${
                  activeSection === "matrix"
                    ? "bg-accent text-white"
                    : "text-ink-secondary hover:text-heading"
                }`}
              >
                <Table2 aria-hidden="true" className="hidden h-3.5 w-3.5 sm:block" />
                <span>Tabel</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === "draft"}
                onClick={() => setActiveSection("draft")}
                className={`inline-flex min-h-[34px] items-center justify-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium transition-colors sm:px-3 ${
                  activeSection === "draft"
                    ? "bg-accent text-white"
                    : "text-ink-secondary hover:text-heading"
                }`}
              >
                <BookOpenText aria-hidden="true" className="hidden h-3.5 w-3.5 sm:block" />
                <span>Draft Bab 2</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === "discussion"}
                onClick={() => setActiveSection("discussion")}
                className={`inline-flex min-h-[34px] items-center justify-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium transition-colors sm:px-3 ${
                  activeSection === "discussion"
                    ? "bg-accent text-white"
                    : "text-ink-secondary hover:text-heading"
                }`}
              >
                <Layers aria-hidden="true" className="hidden h-3.5 w-3.5 sm:block" />
                <span>Peta Bab 4</span>
              </button>
            </div>

            {activeSection === "matrix" && (
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-elevated px-3 py-1.5 text-xs font-medium text-ink-strong hover:border-accent-soft/45 hover:text-heading"
                >
                  {copiedSection === "markdown" ? (
                    <>
                      <Check aria-hidden="true" className="h-3.5 w-3.5 text-ok" />
                      <span className="text-ok">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy aria-hidden="true" className="h-3.5 w-3.5 text-accent-soft" />
                      <span>Markdown</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-elevated px-3 py-1.5 text-xs font-medium text-ink-strong hover:border-accent-soft/45 hover:text-heading"
                >
                  <FileSpreadsheet aria-hidden="true" className="h-3.5 w-3.5 text-accent-soft" />
                  <span>CSV</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleDownloadDocx()}
                  disabled={downloadingDocx}
                  className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                >
                  {downloadingDocx ? (
                    <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download aria-hidden="true" className="h-3.5 w-3.5" />
                  )}
                  <span>Word (.docx)</span>
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 sm:py-6">
          {activeSection === "discussion" ? (
            <div className="mx-auto max-w-3xl space-y-5">
              <section className="rounded-xl border border-line-strong bg-canvas p-4 sm:p-5">
                <label
                  htmlFor="user-finding-input"
                  className="mb-1.5 block text-xs font-semibold text-heading"
                >
                  Temuan Penelitian Anda (Opsional)
                </label>
                <textarea
                  id="user-finding-input"
                  rows={3}
                  value={userFinding}
                  onChange={(e) => setUserFinding(e.target.value)}
                  placeholder="Contoh: hasil uji kami menunjukkan akurasi meningkat 12% pada sampel lokal..."
                  className="w-full rounded-lg border border-line-strong bg-surface p-2.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent-soft"
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  <span className="text-xs text-ink-secondary">
                    Membandingkan {matrix.rows.length} jurnal untuk Bab 4 Pembahasan.
                  </span>
                  <button
                    type="button"
                    disabled={loadingDiscussion}
                    onClick={() => void handleGenerateDiscussion()}
                    className="btn-tactile inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                  >
                    {loadingDiscussion ? (
                      <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Layers aria-hidden="true" className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {loadingDiscussion
                        ? "Memetakan..."
                        : discussionResult
                          ? "Petakan Ulang"
                          : "Petakan Persamaan & Perbedaan"}
                    </span>
                  </button>
                </div>
              </section>

              {discussionError && (
                <div className="flex items-start justify-between gap-3 rounded-xl border border-danger/35 bg-danger/10 p-4 text-xs text-danger-soft">
                  <div className="flex items-start gap-2">
                    <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{discussionError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleGenerateDiscussion()}
                    className="shrink-0 rounded-lg border border-danger/40 px-2.5 py-1 font-semibold hover:bg-danger/15"
                  >
                    Coba Lagi
                  </button>
                </div>
              )}

              {loadingDiscussion && (
                <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-canvas px-6 py-12 text-center">
                  <Loader2 aria-hidden="true" className="h-7 w-7 animate-spin text-accent-soft" />
                  <p className="mt-3 text-sm font-semibold text-heading">
                    Memetakan temuan yang sejalan dan bertentangan...
                  </p>
                </div>
              )}

              {!loadingDiscussion && !discussionResult && !discussionError && (
                <div className="rounded-xl border border-line bg-canvas p-6 text-center">
                  <Layers aria-hidden="true" className="mx-auto h-7 w-7 text-accent-soft" />
                  <h3 className="mt-3 text-sm font-semibold text-heading">
                    Siap Menyusun Peta Pembahasan (Bab 4)
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-ink-secondary">
                    Menyandingkan temuan Anda dengan jurnal terpilih: mana yang sejalan (mendukung) dan mana yang berbeda, lengkap dengan paragraf siap pakai.
                  </p>
                </div>
              )}

              {!loadingDiscussion && discussionResult && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-line-strong bg-canvas p-4 sm:p-5">
                    <h3 className="editorial-serif text-base font-semibold text-heading">
                      Ringkasan Pola Temuan
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink-strong">
                      {discussionResult.summary}
                    </p>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <section className="rounded-xl border border-ok/30 bg-canvas p-4">
                      <h4 className="mb-2.5 text-xs font-semibold text-ok">
                        Temuan yang Sejalan ({discussionResult.agreements.length})
                      </h4>
                      {discussionResult.agreements.length === 0 ? (
                        <p className="text-xs text-ink-muted">Tidak ada poin kesamaan spesifik.</p>
                      ) : (
                        <ul className="space-y-2.5 text-xs">
                          {discussionResult.agreements.map((item, idx) => (
                            <li key={idx} className="rounded-lg border border-line bg-surface p-3">
                              <div className="flex items-center justify-between gap-2">
                                <strong className="text-heading">{item.point}</strong>
                                <span className="shrink-0 tabular-nums text-[11px] font-medium text-accent-soft">
                                  {item.papers}
                                </span>
                              </div>
                              <p className="mt-1 leading-relaxed text-ink-body">
                                {item.explanation}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>

                    <section className="rounded-xl border border-warn/30 bg-canvas p-4">
                      <h4 className="mb-2.5 text-xs font-semibold text-warn">
                        Temuan yang Berbeda ({discussionResult.contradictions.length})
                      </h4>
                      {discussionResult.contradictions.length === 0 ? (
                        <p className="text-xs text-ink-muted">Tidak ada kontradiksi signifikan.</p>
                      ) : (
                        <ul className="space-y-2.5 text-xs">
                          {discussionResult.contradictions.map((item, idx) => (
                            <li key={idx} className="rounded-lg border border-line bg-surface p-3">
                              <div className="flex items-center justify-between gap-2">
                                <strong className="text-heading">{item.point}</strong>
                                <span className="shrink-0 tabular-nums text-[11px] font-medium text-accent-soft">
                                  {item.papers}
                                </span>
                              </div>
                              <p className="mt-1 leading-relaxed text-ink-body">
                                {item.explanation}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  </div>

                  <section className="rounded-xl border border-accent/30 bg-canvas p-5">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <h4 className="editorial-serif text-base font-semibold text-heading">
                        Paragraf Pembahasan Siap Pakai (Bab 4)
                      </h4>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyText("bab4", discussionResult.bab4Paragraph)
                        }
                        className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:text-heading"
                      >
                        {copiedSection === "bab4" ? (
                          <>
                            <Check aria-hidden="true" className="h-3 w-3 text-ok" />
                            <span className="text-ok">Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy aria-hidden="true" className="h-3 w-3" />
                            <span>Salin Paragraf</span>
                          </>
                        )}
                      </button>
                    </div>
                    {renderParagraphs(discussionResult.bab4Paragraph, rowTitles)}
                  </section>
                </div>
              )}
            </div>
          ) : activeSection === "draft" ? (
            <div className="mx-auto max-w-3xl space-y-5">
              <section className="rounded-xl border border-line-strong bg-canvas p-4 sm:p-5">
                <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
                  <div>
                    <label
                      htmlFor="draft-topic-input"
                      className="mb-1.5 block text-xs font-semibold text-heading"
                    >
                      Topik Fokus Bab 2 (Opsional)
                    </label>
                    <input
                      id="draft-topic-input"
                      type="text"
                      value={draftTopic}
                      onChange={(e) => setDraftTopic(e.target.value)}
                      placeholder="Contoh: penerapan machine learning pada diagnosis klinis"
                      className="min-h-[44px] sm:min-h-[40px] w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-muted focus:border-accent-soft"
                    />
                  </div>

                  <div>
                    <span className="mb-1.5 block text-xs font-semibold text-heading">
                      Gaya Sitasi
                    </span>
                    <div
                      role="group"
                      aria-label="Pilih gaya sitasi"
                      className="inline-flex rounded-lg border border-line-strong bg-surface p-1"
                    >
                      <button
                        type="button"
                        onClick={() => setCitationStyle("apa")}
                        className={`min-h-[32px] rounded-md px-3 text-xs font-medium transition-colors ${
                          citationStyle === "apa"
                            ? "bg-accent text-white"
                            : "text-ink-secondary hover:text-heading"
                        }`}
                      >
                        APA (Penulis, Tahun)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCitationStyle("ieee")}
                        className={`min-h-[32px] rounded-md px-3 text-xs font-medium transition-colors ${
                          citationStyle === "ieee"
                            ? "bg-accent text-white"
                            : "text-ink-secondary hover:text-heading"
                        }`}
                      >
                        IEEE [1]
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5">
                  <span className="text-xs text-ink-secondary">
                    Disusun dari {matrix.rows.length} jurnal terpilih tanpa mengarang data.
                  </span>
                  <button
                    type="button"
                    disabled={generatingDraft}
                    onClick={() => void handleGenerateDraft()}
                    className="btn-tactile inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                  >
                    {generatingDraft ? (
                      <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <BookOpenText aria-hidden="true" className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {generatingDraft
                        ? "Menyusun Draft..."
                        : draftResult
                          ? "Susun Ulang Draft"
                          : "Buat Draft Bab 2"}
                    </span>
                  </button>
                </div>
              </section>

              {draftError && (
                <div className="flex items-start justify-between gap-3 rounded-xl border border-danger/35 bg-danger/10 p-4 text-xs text-danger-soft">
                  <div className="flex items-start gap-2">
                    <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{draftError}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleGenerateDraft()}
                    className="shrink-0 rounded-lg border border-danger/40 px-2.5 py-1 font-semibold hover:bg-danger/15"
                  >
                    Coba Lagi
                  </button>
                </div>
              )}

              {generatingDraft && (
                <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-canvas px-6 py-12 text-center">
                  <Loader2 aria-hidden="true" className="h-7 w-7 animate-spin text-accent-soft" />
                  <p className="mt-3 text-sm font-semibold text-heading">
                    Menyusun paragraf Tinjauan Pustaka dari {matrix.rows.length} jurnal...
                  </p>
                  <p className="mt-1 text-xs text-ink-secondary">
                    Merangkai perbandingan metode, temuan utama, dan celah penelitian.
                  </p>
                </div>
              )}

              {!generatingDraft && !draftResult && !draftError && (
                <div className="rounded-xl border border-line bg-canvas p-6 text-center">
                  <BookOpenText aria-hidden="true" className="mx-auto h-7 w-7 text-accent-soft" />
                  <h3 className="mt-3 text-sm font-semibold text-heading">
                    Siap Mengubah Matriks Menjadi Draft Bab 2
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-ink-secondary">
                    Fitur ini menyusun 4 subbab naratif Tinjauan Pustaka (ruang lingkup, perbandingan metodologi, sintesis temuan, dan celah penelitian) beserta Daftar Pustaka siap unduh ke Word (.docx).
                  </p>
                </div>
              )}

              {!generatingDraft && draftResult && (
                <article className="space-y-4 rounded-xl border border-line-strong bg-canvas p-5 sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                    <div>
                      <span className="text-[11px] font-medium text-accent-soft">
                        Draft Tinjauan Pustaka ({draftResult.citationStyle.toUpperCase()})
                      </span>
                      <h3 className="editorial-serif mt-0.5 text-lg font-semibold text-heading sm:text-xl">
                        {draftResult.title}
                      </h3>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyDraft}
                        className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink-strong hover:border-accent-soft/45 hover:text-heading"
                      >
                        {copiedSection === "draft" ? (
                          <>
                            <Check aria-hidden="true" className="h-3.5 w-3.5 text-ok" />
                            <span className="text-ok">Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy aria-hidden="true" className="h-3.5 w-3.5" />
                            <span>Salin Teks</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={downloadingDraftDocx}
                        onClick={() => void handleDownloadDraftDocx()}
                        className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                      >
                        {downloadingDraftDocx ? (
                          <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Download aria-hidden="true" className="h-3.5 w-3.5" />
                        )}
                        <span>Unduh Word (.docx)</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {draftResult.markdownContent
                      .split(/\n+/)
                      .map((line) => line.trim())
                      .filter(Boolean)
                      .map((line, idx) => {
                        if (line.startsWith("## ")) {
                          return (
                            <h4
                              key={idx}
                              className="editorial-serif pt-2 text-base font-semibold text-heading"
                            >
                              {line.slice(3).trim()}
                            </h4>
                          );
                        }
                        if (line.startsWith("### ")) {
                          return (
                            <h5
                              key={idx}
                              className="pt-1 text-sm font-semibold text-heading"
                            >
                              {line.slice(4).trim()}
                            </h5>
                          );
                        }
                        return (
                          <p
                            key={idx}
                            className="text-[13.5px] leading-[1.8] text-ink-strong"
                          >
                            {draftResult.citationStyle === "ieee" ? (
                              <FootnoteLinkedText
                                text={line}
                                idPrefix="matrix-paper-"
                                maxIndex={rowTitles.length}
                                titles={rowTitles}
                              />
                            ) : (
                              line
                            )}
                          </p>
                        );
                      })}
                  </div>

                  {draftResult.references.length > 0 && (
                    <div className="border-t border-line pt-4">
                      <h4 className="editorial-serif mb-2.5 text-base font-semibold text-heading">
                        Daftar Pustaka
                      </h4>
                      <ul className="space-y-2 text-xs leading-relaxed text-ink-body">
                        {draftResult.references.map((ref, idx) => (
                          <li key={idx} className="pl-4 -indent-4">
                            {ref}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              )}
            </div>
          ) : (
            <>
          {/* Editorial Synthesis & Research Gaps */}
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-accent/30 bg-canvas p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-accent/15 text-accent-soft">
                    <Layers className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="editorial-serif text-[17px] font-semibold text-heading">
                    Sintesis Lintas Jurnal
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText("synthesis", matrix.synthesis)
                  }
                  className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition-colors hover:border-line-strong hover:text-heading"
                >
                  {copiedSection === "synthesis" ? (
                    <>
                      <Check className="h-3 w-3 text-ok" />
                      <span className="text-ok">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>
              {renderParagraphs(matrix.synthesis, rowTitles)}
            </section>

            <section className="rounded-xl border border-line-strong bg-canvas p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-elevated text-accent-soft">
                    <Lightbulb className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="editorial-serif text-[17px] font-semibold text-heading">
                    Celah Penelitian (Research Gaps)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyText("gaps", matrix.researchGaps)}
                  className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition-colors hover:border-line-strong hover:text-heading"
                >
                  {copiedSection === "gaps" ? (
                    <>
                      <Check className="h-3 w-3 text-ok" />
                      <span className="text-ok">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>
              {renderParagraphs(matrix.researchGaps, rowTitles)}
            </section>
          </div>

          {/* Clickable Footnote / Reference Index */}
          {matrix.rows.length > 0 && (
            <nav
              aria-label="Indeks catatan referensi jurnal"
              className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-canvas/90 px-4 py-2.5 text-xs"
            >
              <span className="shrink-0 font-semibold text-ink-secondary">
                Indeks Jurnal:
              </span>
              {matrix.rows.map((row, idx) => (
                <a
                  key={idx}
                  href={`#matrix-paper-${idx + 1}`}
                  onClick={(e) => {
                    e.preventDefault();
                    jumpToAnchor(`matrix-paper-${idx + 1}`);
                  }}
                  title={row.title}
                  className="inline-flex max-w-[280px] items-center gap-1.5 rounded-full border border-line-strong bg-surface px-2.5 py-1 text-[11px] text-ink-strong transition-colors hover:border-accent-soft hover:text-heading"
                >
                  <span className="tabular-nums font-semibold text-accent-soft">
                    [{idx + 1}]
                  </span>
                  <span className="truncate">{row.title}</span>
                </a>
              ))}
            </nav>
          )}

          {/* Comparison Section */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h3 className="editorial-serif text-base font-semibold text-heading">
                  Perbandingan Detail Jurnal
                </h3>
                <span className="rounded-full border border-line-strong bg-elevated px-2.5 py-0.5 tabular-nums text-xs font-medium text-ink-secondary">
                  {matrix.rows.length} artikel
                </span>
              </div>

              <div
                role="tablist"
                aria-label="Mode tampilan matriks"
                className="inline-flex items-center rounded-full border border-line-strong bg-canvas p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === "table"}
                  onClick={() => setViewMode("table")}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    viewMode === "table"
                      ? "bg-accent text-white"
                      : "text-ink-secondary hover:text-heading"
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" />
                  <span>Tabel</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === "cards"}
                  onClick={() => setViewMode("cards")}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    viewMode === "cards"
                      ? "bg-accent text-white"
                      : "text-ink-secondary hover:text-heading"
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span>Kartu</span>
                </button>
              </div>
            </div>

            {viewMode === "table" ? (
              <div className="-mx-4 overflow-x-auto border-y border-line-strong bg-canvas sm:-mx-6">
                <table className="w-full min-w-[1120px] table-fixed border-collapse text-left text-[13px]">
                  <thead className="sticky top-0 z-10 bg-elevated">
                    <tr className="divide-x divide-line/60 border-b border-line-strong text-xs font-semibold text-ink-secondary">
                      <th className="sticky left-0 z-20 w-[22%] min-w-[230px] bg-elevated/95 px-4 py-3 font-semibold text-heading">
                        Jurnal
                      </th>
                      <th className="w-[15%] min-w-[160px] px-4 py-3 font-semibold">
                        Tujuan
                      </th>
                      <th className="w-[15%] min-w-[160px] px-4 py-3 font-semibold">
                        Metode
                      </th>
                      <th className="w-[14%] min-w-[150px] px-4 py-3 font-semibold">
                        Sampel / Data
                      </th>
                      <th className="w-[19%] min-w-[210px] bg-accent/[0.06] px-4 py-3 font-semibold text-accent-soft">
                        Temuan Utama
                      </th>
                      <th className="w-[15%] min-w-[160px] px-4 py-3 font-semibold">
                        Keterbatasan
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {matrix.rows.map((row, idx) => (
                      <tr
                        key={idx}
                        id={`matrix-paper-${idx + 1}`}
                        className="group scroll-mt-4 divide-x divide-line/60 align-top transition-colors even:bg-surface/55 hover:bg-elevated/65"
                      >
                        <td className="sticky left-0 z-[5] bg-canvas px-4 py-4 transition-colors group-even:bg-surface group-hover:bg-elevated/95">
                          <div className="mb-1.5 flex items-center gap-1.5">
                            <span className="inline-flex h-5 min-w-[24px] items-center justify-center rounded bg-elevated px-1.5 tabular-nums text-[11px] font-semibold text-ink-secondary">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <span className="rounded-md bg-accent/15 px-2 py-0.5 tabular-nums text-[11px] font-semibold text-accent-soft">
                              {row.tier}
                            </span>
                          </div>
                          <p className="editorial-serif font-semibold leading-snug text-heading">
                            {row.title}
                          </p>
                          <p className="mt-1.5 text-[11px] leading-snug text-ink-secondary">
                            {row.authorsYear}
                          </p>
                        </td>
                        <td className="px-4 py-4 leading-relaxed text-ink-body">
                          {row.objective}
                        </td>
                        <td className="px-4 py-4 leading-relaxed text-ink-body">
                          {row.method}
                        </td>
                        <td className="px-4 py-4 leading-relaxed text-ink-body">
                          {row.sample}
                        </td>
                        <td className="bg-accent/[0.045] px-4 py-4 leading-relaxed text-ink-strong">
                          {row.findings}
                        </td>
                        <td className="px-4 py-4 leading-relaxed text-ink-body">
                          {row.limitations}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="space-y-3.5">
                {matrix.rows.map((row, idx) => (
                  <article
                    key={idx}
                    id={`matrix-paper-${idx + 1}`}
                    className="scroll-mt-4 rounded-xl border border-line-strong bg-canvas p-4 sm:p-5 xl:grid xl:grid-cols-[290px_1fr] xl:gap-5"
                  >
                    <div className="border-b border-line pb-3 xl:border-b-0 xl:border-r xl:pb-0 xl:pr-5">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="inline-flex h-5 min-w-[26px] items-center justify-center rounded bg-elevated px-1.5 tabular-nums text-[11px] font-semibold text-ink-secondary">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="rounded-md bg-accent/15 px-2 py-0.5 tabular-nums text-[11px] font-semibold text-accent-soft">
                          {row.tier}
                        </span>
                      </div>
                      <h4 className="editorial-serif text-[15px] font-semibold leading-snug text-heading sm:text-base">
                        {row.title}
                      </h4>
                      <p className="mt-1.5 text-xs text-ink-secondary">
                        {row.authorsYear}
                      </p>
                    </div>

                    <div className="mt-3.5 grid gap-3 md:grid-cols-2 xl:mt-0">
                      {[
                        { label: "Tujuan", value: row.objective },
                        { label: "Metode", value: row.method },
                        { label: "Sampel / Data", value: row.sample },
                        { label: "Keterbatasan", value: row.limitations },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="rounded-lg border border-line bg-surface/75 p-3"
                        >
                          <span className="mb-1 block text-xs font-semibold text-ink-secondary">
                            {item.label}
                          </span>
                          <p className="text-xs leading-relaxed text-ink-body">
                            {item.value}
                          </p>
                        </div>
                      ))}

                      <div className="rounded-lg border border-accent/30 bg-accent/[0.06] p-3.5 md:col-span-2">
                        <span className="mb-1 block text-xs font-semibold text-accent-soft">
                          Temuan Utama
                        </span>
                        <p className="text-[13px] leading-relaxed text-ink-strong">
                          {row.findings}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
