"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  Loader2,
  X,
} from "lucide-react";
import { auditPaperCitation, formatCitation } from "@/lib/citation";
import { useBodyScrollLock } from "@/lib/use-scroll-lock";
import type { JournalPaper } from "@/lib/types";

type CheckerFormat = "apa" | "ieee" | "chicago" | "vancouver";

interface BibliographyCheckerModalProps {
  papers: JournalPaper[];
  projectTitle?: string;
  onClose: () => void;
}

const FORMAT_OPTIONS: Array<{ id: CheckerFormat; label: string }> = [
  { id: "apa", label: "APA" },
  { id: "ieee", label: "IEEE" },
  { id: "chicago", label: "Chicago" },
  { id: "vancouver", label: "Vancouver" },
];

export function BibliographyCheckerModal({
  papers,
  projectTitle,
  onClose,
}: BibliographyCheckerModalProps) {
  useBodyScrollLock(true);
  const [format, setFormat] = useState<CheckerFormat>("apa");
  const [copiedAll, setCopiedAll] = useState(false);
  const [downloadingDocx, setDownloadingDocx] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const audited = useMemo(
    () =>
      papers.map((paper) => ({
        paper,
        citation: formatCitation(paper, format),
        audit: auditPaperCitation(paper),
      })),
    [papers, format]
  );

  const completeCount = audited.filter((a) => a.audit.complete).length;
  const incompleteCount = audited.length - completeCount;

  const handleCopyAll = async () => {
    const text = audited.map((a, idx) => `${idx + 1}. ${a.citation}`).join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDownloadDocx = async () => {
    setDownloadingDocx(true);
    setExportError(null);
    try {
      const res = await fetch("/api/bookmarks/export-docx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: projectTitle
            ? `Daftar Pustaka: ${projectTitle}`
            : "Daftar Pustaka SmartSari",
          format,
          items: audited.map((a) => ({ citation: a.citation })),
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setExportError(err.error || "Gagal mengekspor daftar pustaka ke Word.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `daftar-pustaka-${format}-smartsari.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setExportError("Gagal menghubungi server.");
    } finally {
      setDownloadingDocx(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center overscroll-contain bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pemeriksa dan Perapi Daftar Pustaka"
    >
      <div className="animate-sheet-up sm:animate-modal-in flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-line-strong bg-surface text-ink shadow-2xl sm:max-w-3xl sm:rounded-2xl sm:border">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-soft">
              <FileCheck2 aria-hidden="true" className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="editorial-serif truncate text-lg font-semibold text-heading">
                Periksa &amp; Rapikan Daftar Pustaka
              </h2>
              <p className="text-xs text-ink-secondary">
                {audited.length} daftar pustaka · {completeCount} lengkap ·{" "}
                {incompleteCount} perlu dilengkapi
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pemeriksa daftar pustaka"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-line-strong bg-elevated text-ink-secondary hover:text-heading"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </header>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas px-5 py-3">
          <div
            role="group"
            aria-label="Pilih gaya daftar pustaka"
            className="inline-flex rounded-lg border border-line-strong bg-surface p-1"
          >
            {FORMAT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFormat(opt.id)}
                className={`min-h-[32px] rounded-md px-3 text-xs font-medium transition-colors ${
                  format === opt.id
                    ? "bg-accent text-white"
                    : "text-ink-secondary hover:text-heading"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyAll()}
              className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-xs font-medium text-ink-strong hover:border-accent-soft/45 hover:text-heading"
            >
              {copiedAll ? (
                <>
                  <Check aria-hidden="true" className="h-3.5 w-3.5 text-ok" />
                  <span className="text-ok">Semua Tersalin</span>
                </>
              ) : (
                <>
                  <Copy aria-hidden="true" className="h-3.5 w-3.5 text-accent-soft" />
                  <span>Salin Semua</span>
                </>
              )}
            </button>
            <button
              type="button"
              disabled={downloadingDocx || audited.length === 0}
              onClick={() => void handleDownloadDocx()}
              className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
            >
              {downloadingDocx ? (
                <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download aria-hidden="true" className="h-3.5 w-3.5" />
              )}
              <span>Unduh Word (.docx)</span>
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-5 py-4">
          {exportError && (
            <p className="rounded-lg border border-danger/35 bg-danger/10 px-3 py-2 text-xs text-danger-soft">
              {exportError}
            </p>
          )}

          {audited.map((item, idx) => (
            <div
              key={item.paper.paperKey}
              className="rounded-xl border border-line bg-canvas p-3.5"
            >
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold tabular-nums text-ink-muted">
                  Referensi #{idx + 1}
                </span>
                {item.audit.complete ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ok">
                    <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                    Lengkap
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-warn">
                    <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5" />
                    Kurang: {item.audit.missing.join(", ")}
                  </span>
                )}
              </div>
              <p className="text-xs leading-relaxed text-ink-strong">
                {item.citation}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
