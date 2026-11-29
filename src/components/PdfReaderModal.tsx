"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Columns2,
  Copy,
  ExternalLink,
  FileDown,
  FileText,
  Highlighter,
  Languages,
  Loader2,
  Maximize2,
  MessageSquare,
  RefreshCw,
  Send,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { InAppPdfCanvasViewer } from "@/components/InAppPdfCanvasViewer";
import { FootnoteLinkedText } from "@/lib/footnote-links";
import { useBodyScrollLock } from "@/lib/use-scroll-lock";
import {
  getCachedFullTranslation,
  getCachedPaperChat,
  getPaperHighlights,
  notifyQuotaUpdated,
  savePaperHighlights,
  setCachedFullTranslation,
  setCachedPaperChat,
  type HighlightTag,
  type PaperHighlight,
} from "@/lib/local-cache";
import {
  getClientCachedPdf,
  saveClientCachedPdf,
} from "@/lib/pdf-client-cache";
import type { JournalPaper, PaperChatMessage } from "@/lib/types";
import { getSafeHttpUrl } from "@/lib/url";

interface PdfReaderModalProps {
  paper: JournalPaper;
  initialTranslate?: boolean;
  initialDesktopView?: DesktopView;
  initialMobileTab?: MobileTab;
  onViewChange?: (view: {
    desktopView: DesktopView;
    mobileTab: MobileTab;
  }) => void;
  onClose: () => void;
  onDownloadPdf: (paper: JournalPaper) => Promise<void>;
  onDownloadTranslatedDocx: (paper: JournalPaper) => Promise<void>;
}

type DesktopView = "split" | "pdf" | "translate" | "chat" | "notes";
type MobileTab = "pdf" | "translate" | "chat" | "notes";

const CHAT_STARTER_PROMPTS = [
  "Apa metode penelitian & desain studi yang digunakan?",
  "Apa temuan utama dan kontribusi jurnal ini?",
  "Apa keterbatasan penelitian dan saran riset lanjutan?",
  "Buatkan 1 paragraf sitasi siap pakai untuk Bab 2 Tinjauan Pustaka (APA)",
];

function renderInlineMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-heading">
          <FootnoteLinkedText text={part.slice(2, -2)} idPrefix="reader-note-" />
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return (
        <em key={idx} className="italic">
          <FootnoteLinkedText text={part.slice(1, -1)} idPrefix="reader-note-" />
        </em>
      );
    }
    return (
      <span key={idx}>
        <FootnoteLinkedText text={part} idPrefix="reader-note-" />
      </span>
    );
  });
}

function MarkdownView({
  content,
  fontSize = "md",
}: {
  content: string;
  fontSize?: "sm" | "md" | "lg";
}) {
  const blocks = content.replace(/\r\n/g, "\n").split("\n\n");
  const sizeClass =
    fontSize === "sm"
      ? "text-[14px] leading-[1.7]"
      : fontSize === "lg"
        ? "text-[17px] leading-[1.8]"
        : "text-[15px] leading-[1.75]";
  return (
    <div className={`space-y-4 text-ink-strong ${sizeClass}`}>
      {blocks.map((block, i) => {
        const trimmed = block.trim();
        if (!trimmed) return null;

        if (trimmed.startsWith("# ")) {
          return (
            <h2
              key={i}
              className="text-xl font-bold leading-snug tracking-[-0.015em] text-heading"
            >
              {trimmed.slice(2).trim()}
            </h2>
          );
        }
        if (trimmed.startsWith("## ")) {
          return (
            <h3
              key={i}
              className="border-b border-line/80 pb-1.5 pt-3 text-lg font-semibold text-accent-soft"
            >
              {trimmed.slice(3).trim()}
            </h3>
          );
        }
        if (trimmed.startsWith("### ")) {
          return (
            <h4
              key={i}
              className="pt-1.5 text-base font-semibold text-ink"
            >
              {trimmed.slice(4).trim()}
            </h4>
          );
        }
        if (trimmed.startsWith("> ")) {
          return (
            <blockquote
              key={i}
              className="rounded-r-xl border-l-2 border-accent bg-canvas/70 px-4 py-2.5 text-sm italic text-ink-body"
            >
              {renderInlineMarkdown(
                trimmed
                  .split("\n")
                  .map((l) => l.replace(/^>\s?/, ""))
                  .join(" ")
              )}
            </blockquote>
          );
        }

        const lines = trimmed.split("\n");
        if (lines.every((l) => /^[-*•]\s+/.test(l.trim()))) {
          return (
            <ul key={i} className="list-disc space-y-1.5 pl-5">
              {lines.map((l, j) => (
                <li key={j}>
                  {renderInlineMarkdown(l.trim().replace(/^[-*•]\s+/, ""))}
                </li>
              ))}
            </ul>
          );
        }
        if (lines.every((l) => /^\d+\.\s+/.test(l.trim()))) {
          return (
            <ol key={i} className="list-decimal space-y-1.5 pl-5">
              {lines.map((l, j) => (
                <li key={j} id={`reader-note-${j + 1}`} className="scroll-mt-4">
                  {renderInlineMarkdown(l.trim().replace(/^\d+\.\s+/, ""))}
                </li>
              ))}
            </ol>
          );
        }

        return <p key={i}>{renderInlineMarkdown(trimmed)}</p>;
      })}
    </div>
  );
}

const INDONESIAN_WORD_PATTERN =
  /\b(dan|yang|terhadap|pada|untuk|dengan|dari|dalam|pengaruh|analisis|studi|dampak|pertumbuhan|pengembangan|usaha|ekonomi|pembelajaran|penelitian|menggunakan|berbasis|masyarakat|strategi|implementasi)\b/gi;

function isLikelyIndonesian(paper: JournalPaper): boolean {
  if (paper.language?.toUpperCase() === "ID") return true;
  const sample = `${paper.title} ${paper.abstract ?? ""}`;
  const matches = sample.match(INDONESIAN_WORD_PATTERN);
  return (matches?.length ?? 0) >= 2;
}

export function PdfReaderModal({
  paper,
  initialTranslate = false,
  initialDesktopView,
  initialMobileTab,
  onViewChange,
  onClose,
  onDownloadPdf,
  onDownloadTranslatedDocx,
}: PdfReaderModalProps) {
  useBodyScrollLock(true);
  const hasPdf = Boolean(paper.pdfUrl || paper.localPdfUrl);
  const isIndonesianPaper = isLikelyIndonesian(paper);
  const [desktopView, setDesktopView] = useState<DesktopView>(
    initialDesktopView ??
      (initialTranslate ? "split" : hasPdf ? "split" : "pdf")
  );
  const [mobileTab, setMobileTab] = useState<MobileTab>(
    initialMobileTab ?? (initialTranslate ? "translate" : "pdf")
  );

  useEffect(() => {
    onViewChange?.({ desktopView, mobileTab });
  }, [desktopView, mobileTab, onViewChange]);

  const [translating, setTranslating] = useState(initialTranslate);
  const [translatedMarkdown, setTranslatedMarkdown] = useState<string | null>(
    null
  );
  const [translateCached, setTranslateCached] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);

  const [downloadingDocx, setDownloadingDocx] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const [pdfViewMode, setPdfViewMode] = useState<"pdf" | "text">("pdf");
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfData, setPdfData] = useState<ArrayBuffer | null>(null);
  const [pdfCacheLabel, setPdfCacheLabel] = useState<string | null>(null);
  const [pdfLoadError, setPdfLoadError] = useState<string | null>(null);
  const [pdfRetryNonce, setPdfRetryNonce] = useState(0);
  const [localUploadError, setLocalUploadError] = useState<string | null>(null);
  const localFileInputRef = useRef<HTMLInputElement>(null);

  const [extractedPdfText, setExtractedPdfText] = useState<string | null>(
    paper.customText?.trim() || null
  );
  const [pdfTextLoading, setPdfTextLoading] = useState(false);
  const [pdfTextError, setPdfTextError] = useState<string | null>(null);

  const [chatMessages, setChatMessages] = useState<PaperChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatUsedFullText, setChatUsedFullText] = useState<boolean | null>(null);
  const [copiedChatIdx, setCopiedChatIdx] = useState<number | null>(null);
  const [copiedFullTranslation, setCopiedFullTranslation] = useState(false);
  const [readerFontSize, setReaderFontSize] = useState<"sm" | "md" | "lg">(
    "md"
  );
  const [highlights, setHighlights] = useState<PaperHighlight[]>(() =>
    getPaperHighlights(paper.paperKey)
  );
  const [highlightText, setHighlightText] = useState("");
  const [highlightNote, setHighlightNote] = useState("");
  const [highlightTag, setHighlightTag] = useState<HighlightTag>("temuan");
  const [copiedHighlightId, setCopiedHighlightId] = useState<string | null>(
    null
  );
  const [copiedAllHighlights, setCopiedAllHighlights] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const handleSaveHighlight = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = highlightText.trim();
    if (!trimmed) return;
    const nextItem: PaperHighlight = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text: trimmed,
      note: highlightNote.trim() || undefined,
      tag: highlightTag,
      createdAt: new Date().toISOString(),
    };
    const nextList = [nextItem, ...highlights];
    setHighlights(nextList);
    savePaperHighlights(paper.paperKey, nextList);
    setHighlightText("");
    setHighlightNote("");
  };

  const handleDeleteHighlight = (id: string) => {
    const nextList = highlights.filter((h) => h.id !== id);
    setHighlights(nextList);
    savePaperHighlights(paper.paperKey, nextList);
  };

  const handleCaptureSelection = () => {
    const selected = window.getSelection()?.toString().trim();
    if (selected) {
      setHighlightText(selected);
    }
  };

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const saved = window.localStorage.getItem(
          "smartsari:v1:reader_font_size"
        );
        if (saved === "sm" || saved === "md" || saved === "lg") {
          setReaderFontSize(saved);
        }
      } catch {
        // Ignore storage errors
      }
    });
  }, []);

  const changeFontSize = (next: "sm" | "md" | "lg") => {
    setReaderFontSize(next);
    try {
      window.localStorage.setItem("smartsari:v1:reader_font_size", next);
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chatMessages.length, chatLoading]);

  const sendChatMessage = useCallback(
    async (question: string) => {
      const trimmed = question.trim();
      if (!trimmed || chatLoading) return;

      const nextMessages: PaperChatMessage[] = [
        ...chatMessages,
        { role: "user", content: trimmed },
      ];
      setChatMessages(nextMessages);
      setChatInput("");
      setChatLoading(true);
      setChatError(null);

      try {
        const res = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paper: {
              title: paper.title,
              authors: paper.authors,
              year: paper.year,
              venue: paper.venue,
              doi: paper.doi,
              abstract: paper.abstract,
              pdfUrl: paper.pdfUrl,
              customText: paper.customText ?? undefined,
            },
            messages: nextMessages,
          }),
        });
        const data = (await res.json()) as {
          reply?: string;
          usedFullText?: boolean;
          error?: string;
        };
        if (!res.ok || !data.reply) {
          setChatError(data.error || "Gagal mendapatkan jawaban.");
          return;
        }
        const fullTextFlag = Boolean(data.usedFullText);
        setChatUsedFullText(fullTextFlag);
        const updatedMessages: PaperChatMessage[] = [
          ...nextMessages,
          { role: "assistant", content: data.reply! },
        ];
        setChatMessages(updatedMessages);
        setCachedPaperChat(paper.paperKey, {
          messages: updatedMessages,
          usedFullText: fullTextFlag,
        });
      } catch {
        setChatError("Gangguan koneksi saat memproses pertanyaan.");
      } finally {
        setChatLoading(false);
        notifyQuotaUpdated();
      }
    },
    [chatLoading, chatMessages, paper]
  );

  const runTranslate = useCallback(async () => {
    setTranslating(true);
    setTranslateError(null);
    try {
      const res = await fetch("/api/translate", {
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
          language: paper.language,
          scope: "full",
        }),
      });
      const data = (await res.json()) as {
        markdown?: string;
        cached?: boolean;
        error?: string;
      };

      if (!res.ok || !data.markdown) {
        setTranslateError(
          data.error || "Gagal menerjemahkan jurnal ke Bahasa Indonesia."
        );
        return;
      }

      setTranslatedMarkdown(data.markdown);
      setTranslateCached(Boolean(data.cached));
      setCachedFullTranslation(paper.paperKey, {
        markdown: data.markdown,
      });
    } catch {
      setTranslateError("Gangguan koneksi saat memanggil layanan terjemahan.");
    } finally {
      setTranslating(false);
      notifyQuotaUpdated();
    }
  }, [paper]);

  useEffect(() => {
    let active = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);

    queueMicrotask(() => {
      if (!active) return;
      const cachedChat = getCachedPaperChat(paper.paperKey);
      if (cachedChat) {
        setChatMessages(cachedChat.messages);
        setChatUsedFullText(cachedChat.usedFullText);
      }

      const cachedTrans = getCachedFullTranslation(paper.paperKey);
      if (cachedTrans) {
        setTranslatedMarkdown(cachedTrans.markdown);
        setTranslateCached(true);
        setTranslating(false);
      }
    });
    if (!getCachedFullTranslation(paper.paperKey) && initialTranslate) {
      fetch("/api/translate", {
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
          language: paper.language,
          scope: "full",
        }),
      })
        .then(async (res) => {
          const data = (await res.json()) as {
            markdown?: string;
            cached?: boolean;
            error?: string;
          };
          if (!active) return;
          if (!res.ok || !data.markdown) {
            setTranslateError(
              data.error || "Gagal menerjemahkan jurnal ke Bahasa Indonesia."
            );
            return;
          }
          setTranslatedMarkdown(data.markdown);
          setTranslateCached(Boolean(data.cached));
          setCachedFullTranslation(paper.paperKey, {
            markdown: data.markdown,
          });
        })
        .catch(() => {
          if (active) {
            setTranslateError(
              "Gangguan koneksi saat memanggil layanan terjemahan."
            );
          }
        })
        .finally(() => {
          if (active) setTranslating(false);
          notifyQuotaUpdated();
        });
    }

    return () => {
      active = false;
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [initialTranslate, onClose, paper]);

  const pdfProxyUrl =
    paper.pdfUrl && !paper.localPdfUrl
      ? `/api/pdf/view?url=${encodeURIComponent(paper.pdfUrl)}&title=${encodeURIComponent(paper.title)}${paper.doi ? `&doi=${encodeURIComponent(paper.doi)}` : ""}${pdfRetryNonce > 0 ? "&refresh=1" : ""}`
      : null;

  const pdfTextUrl =
    paper.pdfUrl && !paper.localPdfUrl
      ? `/api/pdf/text?url=${encodeURIComponent(paper.pdfUrl)}${paper.doi ? `&doi=${encodeURIComponent(paper.doi)}` : ""}${pdfRetryNonce > 0 ? "&refresh=1" : ""}`
      : null;

  useEffect(() => {
    if (pdfViewMode !== "pdf" || pdfData || pdfLoadError) {
      return;
    }
    if (!paper.localPdfUrl && !pdfProxyUrl) {
      return;
    }

    let active = true;
    queueMicrotask(() => {
      if (active) setPdfLoading(true);
    });

    (async () => {
      try {
        if (paper.localPdfUrl) {
          const res = await fetch(paper.localPdfUrl);
          const buf = await res.arrayBuffer();
          if (!active) return;
          setPdfData(buf);
          setPdfCacheLabel("Berkas lokal");
          return;
        }

        if (pdfRetryNonce === 0) {
          const cached = await getClientCachedPdf(paper.paperKey);
          if (!active) return;
          if (cached?.extractedText && !extractedPdfText) {
            setExtractedPdfText(cached.extractedText);
          }
          if (cached?.blob) {
            const buf = await cached.blob.arrayBuffer();
            if (!active) return;
            setPdfData(buf);
            setPdfCacheLabel("Tersimpan di cache perangkat");
            return;
          }
        }

        if (!pdfProxyUrl) return;
        const res = await fetch(pdfProxyUrl);
        if (!active) return;

        const ct = (res.headers.get("content-type") || "").toLowerCase();
        if (!res.ok || !ct.includes("application/pdf")) {
          const errJson = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          setPdfLoadError(
            errJson.error ||
              "Naskah PDF penuh belum tersedia di cache terbuka."
          );
          return;
        }

        const blob = await res.blob();
        if (!active) return;

        const cacheHeader = res.headers.get("x-smartsari-cache");
        const sourceHeader = res.headers.get("x-smartsari-source") || "cache";
        void saveClientCachedPdf(paper.paperKey, {
          pdfUrl: paper.pdfUrl,
          blob,
          sourceKind: sourceHeader,
        });

        const buf = await blob.arrayBuffer();
        if (!active) return;
        setPdfData(buf);
        setPdfCacheLabel(
          cacheHeader === "HIT"
            ? "Dari cache SmartSari"
            : "Tersimpan ke cache"
        );
      } catch {
        if (active) {
          setPdfLoadError("Naskah PDF penuh belum tersedia di cache terbuka.");
        }
      } finally {
        if (active) setPdfLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [
    pdfProxyUrl,
    paper.localPdfUrl,
    paper.paperKey,
    paper.pdfUrl,
    pdfViewMode,
    pdfData,
    pdfLoadError,
    pdfRetryNonce,
    extractedPdfText,
  ]);

  useEffect(() => {
    if (
      !pdfTextUrl ||
      pdfViewMode !== "text" ||
      extractedPdfText ||
      pdfTextError
    ) {
      return;
    }
    let active = true;
    queueMicrotask(() => {
      if (active) setPdfTextLoading(true);
    });

    (async () => {
      try {
        if (pdfRetryNonce === 0) {
          const cached = await getClientCachedPdf(paper.paperKey);
          if (!active) return;
          if (cached?.extractedText && cached.extractedText.trim().length >= 80) {
            setExtractedPdfText(cached.extractedText);
            return;
          }
        }

        const res = await fetch(pdfTextUrl);
        if (!active) return;
        const data = (await res.json().catch(() => ({}))) as {
          text?: string;
          error?: string;
        };
        if (!res.ok || !data.text) {
          setPdfTextError(
            data.error || "Teks penuh PDF belum tersedia di cache terbuka."
          );
          return;
        }
        setExtractedPdfText(data.text);
        void saveClientCachedPdf(paper.paperKey, {
          pdfUrl: paper.pdfUrl,
          extractedText: data.text,
        });
      } catch {
        if (active) {
          setPdfTextError("Teks penuh PDF belum tersedia di cache terbuka.");
        }
      } finally {
        if (active) setPdfTextLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [
    pdfTextUrl,
    pdfViewMode,
    extractedPdfText,
    pdfTextError,
    paper.paperKey,
    paper.pdfUrl,
    pdfRetryNonce,
  ]);

  const handleRetryCache = () => {
    setPdfLoadError(null);
    setPdfTextError(null);
    setLocalUploadError(null);
    setPdfData(null);
    setPdfRetryNonce((n) => n + 1);
  };

  const handleLocalPdfSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setLocalUploadError(null);

    try {
      const buf = await file.arrayBuffer();
      const magic = new TextDecoder("ascii").decode(new Uint8Array(buf.slice(0, 5)));
      if (!magic.startsWith("%PDF-")) {
        setLocalUploadError("Berkas yang dipilih bukan file PDF yang valid.");
        return;
      }

      const blob = new Blob([buf], { type: "application/pdf" });
      await saveClientCachedPdf(paper.paperKey, {
        pdfUrl: paper.pdfUrl,
        blob,
        sourceKind: "local",
      });
      setPdfLoadError(null);
      setPdfData(buf);
      setPdfCacheLabel("Dimuat dari perangkat");
      setPdfViewMode("pdf");
    } catch {
      setLocalUploadError("Gagal membaca berkas PDF dari perangkat.");
    }
  };

  const handleDocxClick = async () => {
    setDownloadingDocx(true);
    try {
      await onDownloadTranslatedDocx(paper);
    } finally {
      setDownloadingDocx(false);
    }
  };

  const handlePdfClick = async () => {
    setDownloadingPdf(true);
    try {
      await onDownloadPdf(paper);
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Pembaca Jurnal: ${paper.title}`}
      className="animate-modal-in fixed inset-0 z-50 flex flex-col overscroll-contain bg-canvas"
    >
      {/* Top Reader Toolbar */}
      <header className="shrink-0 border-b border-line bg-surface px-3 py-2.5 sm:px-5">
        {/* Mobile 2-Row Compact Reader Header (< lg) */}
        <div className="flex flex-col gap-2 lg:hidden">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                aria-label="Tutup pembaca"
                onClick={onClose}
                className="btn-tactile inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-canvas text-ink-strong hover:bg-elevated hover:text-heading"
              >
                <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              </button>
              {paper.journalMetrics && (
                <span className="inline-flex shrink-0 items-center rounded-md border border-accent/25 bg-accent/12 px-2 py-0.5 text-xs font-semibold tabular-nums text-accent-soft">
                  {paper.journalMetrics.tierLabel}
                  {paper.journalMetrics.impactFactor > 0
                    ? ` · IF ${paper.journalMetrics.impactFactor}`
                    : ""}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {paper.pdfUrl && (
                <button
                  type="button"
                  disabled={downloadingPdf}
                  aria-label="Unduh PDF"
                  onClick={() => void handlePdfClick()}
                  className="btn-tactile inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line-strong bg-elevated text-ink-strong hover:border-accent disabled:opacity-60"
                >
                  {downloadingPdf ? (
                    <Loader2 className="h-4 w-4 animate-spin text-accent-soft" />
                  ) : (
                    <FileDown className="h-4 w-4" />
                  )}
                </button>
              )}

              <button
                type="button"
                disabled={downloadingDocx}
                onClick={() => void handleDocxClick()}
                className="btn-tactile inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
              >
                {downloadingDocx ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FileText className="h-3.5 w-3.5" />
                )}
                <span>Word (.docx)</span>
              </button>
            </div>
          </div>

          <div className="min-w-0 px-0.5">
            <h2
              title={paper.title}
              className="line-clamp-2 text-[15px] font-semibold leading-[1.3] text-heading"
            >
              {paper.title}
            </h2>
            {(paper.authors.length > 0 || paper.venue || paper.year) && (
              <p className="mt-0.5 truncate text-xs text-ink-secondary">
                {[
                  paper.authors.length > 0
                    ? paper.authors.slice(0, 2).join(", ") +
                      (paper.authors.length > 2 ? " dkk." : "")
                    : null,
                  paper.venue,
                  paper.year ? String(paper.year) : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
          </div>
        </div>

        {/* Desktop Single-Row Reader Toolbar (lg+) */}
        <div className="hidden items-center justify-between gap-3 lg:flex">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {paper.journalMetrics && (
              <span className="shrink-0 rounded-md border border-accent/25 bg-accent/12 px-2 py-0.5 text-xs font-semibold tabular-nums text-accent-soft">
                {paper.journalMetrics.tierLabel}
                {paper.journalMetrics.impactFactor > 0
                  ? ` · IF ${paper.journalMetrics.impactFactor}`
                  : ""}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <h2
                title={paper.title}
                className="truncate text-[15px] font-semibold text-heading"
              >
                {paper.title}
              </h2>
              {(paper.authors.length > 0 || paper.venue || paper.year) && (
                <p className="truncate text-xs text-ink-secondary">
                  {[
                    paper.authors.length > 0
                      ? paper.authors.slice(0, 2).join(", ") +
                        (paper.authors.length > 2 ? " dkk." : "")
                      : null,
                    paper.venue,
                    paper.year ? String(paper.year) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 rounded-lg border border-line-strong bg-canvas p-0.5">
            {hasPdf && (
              <>
                <button
                  type="button"
                  onClick={() => setDesktopView("split")}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium ${
                    desktopView === "split"
                      ? "bg-accent text-white"
                      : "text-ink-secondary hover:text-heading"
                  }`}
                >
                  <Columns2 className="h-3.5 w-3.5" />
                  Berdampingan
                </button>
                <button
                  type="button"
                  onClick={() => setDesktopView("pdf")}
                  className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium ${
                    desktopView === "pdf"
                      ? "bg-accent text-white"
                      : "text-ink-secondary hover:text-heading"
                  }`}
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  PDF Penuh
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setDesktopView("translate")}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium ${
                desktopView === "translate"
                  ? "bg-accent text-white"
                  : "text-ink-secondary hover:text-heading"
              }`}
            >
              <Languages className="h-3.5 w-3.5" />
              Terjemahan ID
            </button>
            <button
              type="button"
              onClick={() => setDesktopView("chat")}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium ${
                desktopView === "chat"
                  ? "bg-accent text-white"
                  : "text-ink-secondary hover:text-heading"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Tanya Jurnal
            </button>
            <button
              type="button"
              onClick={() => setDesktopView("notes")}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium ${
                desktopView === "notes"
                  ? "bg-accent text-white"
                  : "text-ink-secondary hover:text-heading"
              }`}
            >
              <Highlighter aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Catatan</span>
              {highlights.length > 0 && (
                <span className="rounded bg-white/20 px-1 text-[10px] tabular-nums">
                  {highlights.length}
                </span>
              )}
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {paper.pdfUrl && (
              <button
                type="button"
                disabled={downloadingPdf}
                onClick={() => void handlePdfClick()}
                className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-elevated px-3 py-1.5 text-xs font-medium text-ink-strong hover:border-accent disabled:opacity-60"
              >
                {downloadingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-accent-soft" />
                ) : (
                  <FileDown className="h-3.5 w-3.5" />
                )}
                <span>Unduh PDF</span>
              </button>
            )}

            <button
              type="button"
              disabled={downloadingDocx}
              onClick={() => void handleDocxClick()}
              className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
            >
              {downloadingDocx ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
              <span>Unduh Word (.docx)</span>
            </button>

            <button
              type="button"
              aria-label="Tutup pembaca"
              onClick={onClose}
              className="btn-tactile inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line-strong text-ink-secondary hover:border-line-hover hover:text-heading"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Tab Switcher */}
      <div className="grid shrink-0 grid-cols-4 border-b border-line bg-surface lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab("pdf")}
          className={`min-h-[44px] whitespace-nowrap border-b-2 px-1 text-xs font-semibold ${
            mobileTab === "pdf"
              ? "border-accent text-accent-soft"
              : "border-transparent text-ink-secondary"
          }`}
        >
          {hasPdf ? "Isi Artikel" : "Artikel"}
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileTab("translate");
            if (!translatedMarkdown && !translating) {
              void runTranslate();
            }
          }}
          className={`min-h-[44px] whitespace-nowrap border-b-2 px-1 text-xs font-semibold ${
            mobileTab === "translate"
              ? "border-accent text-accent-soft"
              : "border-transparent text-ink-secondary"
          }`}
        >
          Terjemahan
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("chat")}
          className={`min-h-[44px] whitespace-nowrap border-b-2 px-1 text-xs font-semibold ${
            mobileTab === "chat"
              ? "border-accent text-accent-soft"
              : "border-transparent text-ink-secondary"
          }`}
        >
          <span>
            Tanya<span className="hidden sm:inline"> Jurnal</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab("notes")}
          className={`min-h-[44px] whitespace-nowrap border-b-2 px-1 text-xs font-semibold ${
            mobileTab === "notes"
              ? "border-accent text-accent-soft"
              : "border-transparent text-ink-secondary"
          }`}
        >
          Catatan{highlights.length > 0 ? ` (${highlights.length})` : ""}
        </button>
      </div>

      {/* Main Split / Single Content Area */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* PDF Viewer Pane */}
        <section
          className={`min-h-0 flex-1 flex-col border-line bg-surface lg:border-r ${
            mobileTab === "pdf" ? "flex" : "hidden lg:flex"
          } ${
            desktopView === "translate" ||
            desktopView === "chat" ||
            desktopView === "notes"
              ? "lg:hidden"
              : ""
          }`}
        >
          <input
            ref={localFileInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => void handleLocalPdfSelect(e)}
          />
          {(pdfProxyUrl || paper.localPdfUrl || pdfData) ? (
            <div className="relative flex h-full w-full flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-3 py-2 text-xs text-ink-secondary">
                <div className="flex items-center gap-2">
                  <div
                    className="inline-flex items-center rounded-md border border-line-strong bg-canvas p-0.5 text-[11px]"
                    role="group"
                    aria-label="Mode tampilan dokumen"
                  >
                    <button
                      type="button"
                      onClick={() => setPdfViewMode("pdf")}
                      className={`rounded px-2 py-0.5 font-medium transition-colors ${
                        pdfViewMode === "pdf"
                          ? "bg-accent text-white"
                          : "text-ink-secondary hover:text-heading"
                      }`}
                    >
                      Tampilan PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => setPdfViewMode("text")}
                      className={`rounded px-2 py-0.5 font-medium transition-colors ${
                        pdfViewMode === "text"
                          ? "bg-accent text-white"
                          : "text-ink-secondary hover:text-heading"
                      }`}
                    >
                      Mode Teks
                    </button>
                  </div>
                  {(pdfViewMode === "text" || Boolean(pdfLoadError)) && (
                    <div
                      className="inline-flex items-center rounded-md border border-line-strong bg-canvas p-0.5 text-[11px]"
                      role="group"
                      aria-label="Ukuran huruf bacaan"
                    >
                      {(
                        [
                          { id: "sm", label: "A-" },
                          { id: "md", label: "A" },
                          { id: "lg", label: "A+" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => changeFontSize(opt.id)}
                          className={`rounded px-1.5 py-0.5 font-medium transition-colors ${
                            readerFontSize === opt.id
                              ? "bg-accent text-white"
                              : "text-ink-secondary hover:text-heading"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {getSafeHttpUrl(paper.pdfUrl) && (
                  <a
                    href={getSafeHttpUrl(paper.pdfUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-accent-soft hover:underline"
                  >
                    Sumber asli <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>

              {pdfViewMode === "text" ? (
                pdfTextLoading ? (
                  <div className="flex flex-1 flex-col items-center justify-center bg-canvas p-4 sm:p-6">
                    <div className="w-full max-w-md space-y-4 rounded-xl border border-line bg-surface p-5">
                      <div className="flex items-center gap-2 text-xs font-medium text-accent-soft">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Menyiapkan teks artikel dari cache SmartSari...</span>
                      </div>
                      <div className="space-y-2.5 border-t border-line pt-4">
                        <div className="h-4 w-4/5 animate-pulse motion-reduce:animate-none rounded bg-line" />
                        <div className="h-3 w-1/2 animate-pulse motion-reduce:animate-none rounded bg-elevated" />
                        <div className="mt-4 h-24 w-full animate-pulse motion-reduce:animate-none rounded-lg bg-elevated" />
                        <div className="h-3 w-full animate-pulse motion-reduce:animate-none rounded bg-line" />
                        <div className="h-3 w-11/12 animate-pulse motion-reduce:animate-none rounded bg-line" />
                      </div>
                    </div>
                  </div>
                ) : extractedPdfText ? (
                  <div className="flex-1 overflow-y-auto bg-canvas">
                    <article className="mx-auto w-full max-w-[68ch] px-4 py-5 sm:px-6">
                      <header className="mb-5 border-b border-line pb-4">
                        <h3 className="text-lg font-semibold leading-snug text-heading">
                          {paper.title}
                        </h3>
                        {(paper.authors.length > 0 || paper.venue || paper.year) && (
                          <p className="mt-1.5 text-xs text-ink-secondary">
                            {[
                              paper.authors.length > 0
                                ? paper.authors.slice(0, 4).join(", ") +
                                  (paper.authors.length > 4 ? " dkk." : "")
                                : null,
                              paper.venue,
                              paper.year ? String(paper.year) : null,
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </p>
                        )}
                      </header>
                      <div
                        className={`space-y-3.5 text-ink-strong ${
                          readerFontSize === "sm"
                            ? "text-[14px] leading-[1.7]"
                            : readerFontSize === "lg"
                              ? "text-[17px] leading-[1.8]"
                              : "text-[15px] leading-[1.75]"
                        }`}
                      >
                        {extractedPdfText
                          .split(/\n{2,}/)
                          .map((para) => para.trim())
                          .filter(Boolean)
                          .map((para, idx) => (
                            <p key={idx} className="whitespace-pre-line">
                              {para}
                            </p>
                          ))}
                      </div>
                    </article>
                  </div>
                ) : (
                  <div className="flex-1 overflow-y-auto bg-canvas">
                    <div className="mx-auto w-full max-w-[68ch] space-y-5 px-4 py-5 sm:px-6">
                      <div className="rounded-xl border border-line bg-surface p-3.5">
                        <p className="text-xs leading-relaxed text-ink-secondary">
                          Naskah PDF penuh belum tersedia di cache terbuka. Anda
                          sedang membaca ringkasan artikel di dalam SmartSari.
                        </p>
                        {localUploadError && (
                          <p className="mt-1.5 text-xs text-warn">
                            {localUploadError}
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {paper.pdfUrl && (
                            <button
                              type="button"
                              onClick={handleRetryCache}
                              className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              Coba Simpan ke Cache
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => localFileInputRef.current?.click()}
                            className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line-strong bg-elevated px-3 py-1.5 text-xs font-medium text-ink-strong hover:border-accent"
                          >
                            <Upload className="h-3.5 w-3.5" />
                            Muat PDF Lokal
                          </button>
                          {getSafeHttpUrl(paper.pdfUrl || paper.landingUrl) && (
                            <a
                              href={getSafeHttpUrl(paper.pdfUrl || paper.landingUrl)!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line-strong bg-canvas px-3 py-1.5 text-xs font-medium text-ink-secondary hover:border-accent hover:text-heading"
                            >
                              Sumber Penerbit{" "}
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </div>

                      <article className="space-y-3 border-t border-line pt-4">
                        <h3 className="text-lg font-semibold leading-snug text-heading">
                          {paper.title}
                        </h3>
                        {(paper.authors.length > 0 || paper.venue || paper.year) && (
                          <p className="text-xs text-ink-secondary">
                            {[
                              paper.authors.length > 0
                                ? paper.authors.slice(0, 4).join(", ") +
                                  (paper.authors.length > 4 ? " dkk." : "")
                                : null,
                              paper.venue,
                              paper.year ? String(paper.year) : null,
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </p>
                        )}
                        <div className="pt-2">
                          <h4 className="mb-1.5 text-xs font-semibold text-ink-secondary">
                            Abstrak / Ringkasan Artikel
                          </h4>
                          <p
                            className={`text-ink-strong ${
                              readerFontSize === "sm"
                                ? "text-[14px] leading-[1.7]"
                                : readerFontSize === "lg"
                                  ? "text-[17px] leading-[1.8]"
                                  : "text-[15px] leading-[1.75]"
                            }`}
                          >
                            {paper.abstract ||
                              "Abstrak lengkap belum disediakan oleh penerbit. Silakan muat PDF lokal atau buka tautan sumber penerbit di atas."}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-3">
                          <button
                            type="button"
                            onClick={() => {
                              setMobileTab("chat");
                              setDesktopView("chat");
                            }}
                            className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-strong hover:border-accent"
                          >
                            <MessageSquare className="h-3.5 w-3.5 text-accent-soft" />
                            Tanya Isi Artikel
                          </button>
                          {!isIndonesianPaper && (
                            <button
                              type="button"
                              onClick={() => {
                                setMobileTab("translate");
                                setDesktopView("translate");
                                if (!translatedMarkdown && !translating) {
                                  void runTranslate();
                                }
                              }}
                              className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-accent/35 bg-accent/10 px-3.5 py-1.5 text-xs font-medium text-accent-soft hover:border-accent"
                            >
                              <Languages className="h-3.5 w-3.5" />
                              Terjemahkan ke Indonesia
                            </button>
                          )}
                        </div>
                      </article>
                    </div>
                  </div>
                )
              ) : pdfLoading ? (
                <div className="flex flex-1 flex-col items-center justify-center bg-canvas p-4 sm:p-6">
                  <div className="w-full max-w-md space-y-4 rounded-xl border border-line bg-surface p-5">
                    <div className="flex items-center gap-2 text-xs font-medium text-accent-soft">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Menyiapkan dokumen PDF ke cache SmartSari...</span>
                    </div>
                    <div className="space-y-2.5 border-t border-line pt-4">
                      <div className="h-4 w-4/5 animate-pulse motion-reduce:animate-none rounded bg-line" />
                      <div className="h-3 w-1/2 animate-pulse motion-reduce:animate-none rounded bg-elevated" />
                      <div className="mt-4 h-24 w-full animate-pulse motion-reduce:animate-none rounded-lg bg-elevated" />
                      <div className="h-3 w-full animate-pulse motion-reduce:animate-none rounded bg-line" />
                      <div className="h-3 w-11/12 animate-pulse motion-reduce:animate-none rounded bg-line" />
                      <div className="h-3 w-3/4 animate-pulse motion-reduce:animate-none rounded bg-elevated" />
                    </div>
                  </div>
                </div>
              ) : pdfData ? (
                <InAppPdfCanvasViewer
                  pdfData={pdfData}
                  title={paper.title}
                  cacheLabel={pdfCacheLabel}
                  onLoadError={() => {
                    setPdfData(null);
                    setPdfLoadError(
                      "Naskah PDF penuh belum dapat dirender di penampil internal."
                    );
                  }}
                />
              ) : (
                <div className="flex-1 overflow-y-auto bg-canvas">
                  <div className="mx-auto w-full max-w-[68ch] space-y-5 px-4 py-5 sm:px-6">
                    <div className="rounded-xl border border-line bg-surface p-3.5">
                      <p className="text-xs leading-relaxed text-ink-secondary">
                        Naskah PDF penuh belum tersedia di cache terbuka. Anda
                        sedang membaca ringkasan artikel di dalam SmartSari.
                      </p>
                      {localUploadError && (
                        <p className="mt-1.5 text-xs text-warn">
                          {localUploadError}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {paper.pdfUrl && (
                          <button
                            type="button"
                            onClick={handleRetryCache}
                            className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Coba Simpan ke Cache
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => localFileInputRef.current?.click()}
                          className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line-strong bg-elevated px-3 py-1.5 text-xs font-medium text-ink-strong hover:border-accent"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          Muat PDF Lokal
                        </button>
                        {getSafeHttpUrl(paper.pdfUrl || paper.landingUrl) && (
                          <a
                            href={getSafeHttpUrl(paper.pdfUrl || paper.landingUrl)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line-strong bg-canvas px-3 py-1.5 text-xs font-medium text-ink-secondary hover:border-accent hover:text-heading"
                          >
                            Sumber Penerbit{" "}
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>

                    <article className="space-y-3 border-t border-line pt-4">
                      <h3 className="text-lg font-semibold leading-snug text-heading">
                        {paper.title}
                      </h3>
                      {(paper.authors.length > 0 || paper.venue || paper.year) && (
                        <p className="text-xs text-ink-secondary">
                          {[
                            paper.authors.length > 0
                              ? paper.authors.slice(0, 4).join(", ") +
                                (paper.authors.length > 4 ? " dkk." : "")
                              : null,
                            paper.venue,
                            paper.year ? String(paper.year) : null,
                          ]
                            .filter(Boolean)
                            .join(", ")}
                        </p>
                      )}
                      <div className="pt-2">
                        <h4 className="mb-1.5 text-xs font-semibold text-ink-secondary">
                          Abstrak / Ringkasan Artikel
                        </h4>
                        <p
                          className={`text-ink-strong ${
                            readerFontSize === "sm"
                              ? "text-[14px] leading-[1.7]"
                              : readerFontSize === "lg"
                                ? "text-[17px] leading-[1.8]"
                                : "text-[15px] leading-[1.75]"
                          }`}
                        >
                          {paper.abstract ||
                            "Abstrak lengkap belum disediakan oleh penerbit. Silakan muat PDF lokal atau buka tautan sumber penerbit di atas."}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-3">
                        <button
                          type="button"
                          onClick={() => {
                            setMobileTab("chat");
                            setDesktopView("chat");
                          }}
                          className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-strong hover:border-accent"
                        >
                          <MessageSquare className="h-3.5 w-3.5 text-accent-soft" />
                          Tanya Isi Artikel
                        </button>
                        {!isIndonesianPaper && (
                          <button
                            type="button"
                            onClick={() => {
                              setMobileTab("translate");
                              setDesktopView("translate");
                              if (!translatedMarkdown && !translating) {
                                void runTranslate();
                              }
                            }}
                            className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-accent/35 bg-accent/10 px-3.5 py-1.5 text-xs font-medium text-accent-soft hover:border-accent"
                          >
                            <Languages className="h-3.5 w-3.5" />
                            Terjemahkan ke Indonesia
                          </button>
                        )}
                      </div>
                    </article>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto bg-canvas">
              <div className="mx-auto w-full max-w-[68ch] space-y-5 px-4 py-5 sm:px-6">
                <div className="rounded-xl border border-line bg-surface p-3.5">
                  <p className="text-xs leading-relaxed text-ink-secondary">
                    Naskah PDF penuh belum tersedia di cache terbuka. Anda sedang
                    membaca ringkasan artikel di dalam SmartSari.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => localFileInputRef.current?.click()}
                      className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Muat PDF Lokal
                    </button>
                    {getSafeHttpUrl(paper.landingUrl) && (
                      <a
                        href={getSafeHttpUrl(paper.landingUrl)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line-strong bg-elevated px-3 py-1.5 text-xs font-medium text-ink-strong hover:border-accent"
                      >
                        Sumber Penerbit <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>

                <article className="space-y-3 border-t border-line pt-4">
                  <h3 className="text-lg font-semibold leading-snug text-heading">
                    {paper.title}
                  </h3>
                  {(paper.authors.length > 0 || paper.venue || paper.year) && (
                    <p className="text-xs text-ink-secondary">
                      {[
                        paper.authors.length > 0
                          ? paper.authors.slice(0, 4).join(", ") +
                            (paper.authors.length > 4 ? " dkk." : "")
                          : null,
                        paper.venue,
                        paper.year ? String(paper.year) : null,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  )}
                  <div className="pt-2">
                    <h4 className="mb-1.5 text-xs font-semibold text-ink-secondary">
                      Abstrak / Ringkasan Artikel
                    </h4>
                    <p className="text-[15px] leading-[1.75] text-ink-strong">
                      {paper.abstract ||
                        "Abstrak lengkap belum disediakan oleh penerbit."}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileTab("chat");
                        setDesktopView("chat");
                      }}
                      className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3.5 py-1.5 text-xs font-medium text-ink-strong hover:border-accent"
                    >
                      <MessageSquare className="h-3.5 w-3.5 text-accent-soft" />
                      Tanya Isi Artikel
                    </button>
                    {!isIndonesianPaper && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileTab("translate");
                          setDesktopView("translate");
                          if (!translatedMarkdown && !translating) {
                            void runTranslate();
                          }
                        }}
                        className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-accent/35 bg-accent/10 px-3.5 py-1.5 text-xs font-medium text-accent-soft hover:border-accent"
                      >
                        <Languages className="h-3.5 w-3.5" />
                        Terjemahkan ke Indonesia
                      </button>
                    )}
                  </div>
                </article>
              </div>
            </div>
          )}
        </section>

        {/* Auto-Translate Pane */}
        <section
          className={`min-h-0 flex-1 flex-col overflow-y-auto bg-canvas ${
            mobileTab === "translate" ? "flex" : "hidden lg:flex"
          } ${
            desktopView === "pdf" ||
            desktopView === "chat" ||
            desktopView === "notes"
              ? "lg:hidden"
              : ""
          }`}
        >
          <div className="mx-auto w-full max-w-[70ch] p-4 sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-heading">
                  <Languages className="h-4 w-4 text-accent-soft" />
                  Terjemahan Otomatis ke Bahasa Indonesia
                </div>
                <p className="mt-0.5 text-[11px] text-ink-secondary">
                  Deteksi otomatis bahasa sumber (Inggris, Mandarin, Jepang,
                  Jerman, Arab, dll.)
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div
                  className="inline-flex items-center rounded-lg border border-line-strong bg-surface p-0.5 text-[11px]"
                  role="group"
                  aria-label="Ukuran huruf bacaan"
                >
                  {(
                    [
                      { id: "sm", label: "A-" },
                      { id: "md", label: "A" },
                      { id: "lg", label: "A+" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => changeFontSize(opt.id)}
                      className={`rounded-md px-2 py-0.5 font-medium transition-colors ${
                        readerFontSize === opt.id
                          ? "bg-accent text-white"
                          : "text-ink-secondary hover:text-heading"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={translating}
                  onClick={() => void runTranslate()}
                  className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
                >
                {translating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Languages className="h-3.5 w-3.5" />
                )}
                {translating
                  ? "Menerjemahkan..."
                  : translatedMarkdown
                    ? "Terjemahkan Ulang"
                    : "Terjemahkan Sekarang"}
              </button>
              </div>
            </div>

            {translateError && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-danger/35 bg-danger/10 p-4 text-sm text-danger-soft">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{translateError}</span>
              </div>
            )}

            {translating && (
              <div className="space-y-3 rounded-xl border border-line bg-surface p-5">
                <div className="flex items-center gap-2 text-xs font-medium text-accent-soft">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Mengekstrak teks &amp; menerjemahkan dengan SmartSari...
                </div>
                <div className="h-4 w-3/4 animate-pulse rounded bg-line" />
                <div className="h-4 w-full animate-pulse rounded bg-line" />
                <div className="h-4 w-5/6 animate-pulse rounded bg-line" />
              </div>
            )}

            {!translating && translatedMarkdown && (() => {
              const wordCount = translatedMarkdown
                .trim()
                .split(/\s+/)
                .filter(Boolean).length;
              const readMinutes = Math.max(1, Math.round(wordCount / 200));
              return (
              <article className="rounded-xl border border-line bg-surface p-5 sm:p-7">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3 text-[11px] text-ink-muted">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-ink-secondary">
                      SmartSari by AirEvo
                    </span>
                    <span>
                      ~{readMinutes} mnt baca ({wordCount.toLocaleString("id-ID")} kata)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {translateCached && (
                      <span className="rounded bg-accent/15 px-2 py-0.5 font-medium text-accent-soft">
                        Arsip Cache
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard
                          .writeText(translatedMarkdown)
                          .then(() => {
                            setCopiedFullTranslation(true);
                            setTimeout(
                              () => setCopiedFullTranslation(false),
                              1800
                            );
                          })
                          .catch(() => {});
                      }}
                      className="inline-flex items-center gap-1 rounded border border-line-strong bg-elevated px-2 py-0.5 font-medium text-ink-body transition-colors hover:border-accent-soft/45 hover:text-heading"
                    >
                      {copiedFullTranslation ? (
                        <>
                          <Check className="h-3 w-3 text-ok" />
                          <span className="text-ok">Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Salin teks</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <MarkdownView
                  content={translatedMarkdown}
                  fontSize={readerFontSize}
                />
              </article>
              );
            })()}

            {!translating && !translatedMarkdown && !translateError && (
              <div className="rounded-xl border border-line bg-surface p-6 text-center">
                <p className="text-base font-semibold text-heading">
                  Siap Menerjemahkan Jurnal Ini
                </p>
                <p className="mt-1 text-xs text-ink-secondary">
                  Klik tombol &ldquo;Terjemahkan Sekarang&rdquo; di atas untuk
                  membaca isi jurnal dalam Bahasa Indonesia yang rapi.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Tanya AI (Chat with PDF / Paper) Pane */}
        <section
          className={`min-h-0 flex-1 flex-col bg-canvas ${
            mobileTab === "chat"
              ? "flex"
              : desktopView === "chat"
                ? "hidden lg:flex"
                : "hidden"
          }`}
        >
          <div className="mx-auto flex h-full w-full max-w-[74ch] flex-col p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/15 text-accent-soft">
                  <MessageSquare className="h-3.5 w-3.5" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-heading">
                    Tanya Jurnal Ini
                  </h3>
                  <p className="text-[11px] text-ink-muted">
                    {chatUsedFullText === true
                      ? "Konteks: teks lengkap PDF"
                      : paper.pdfUrl
                        ? "Konteks: PDF penuh / abstrak otomatis"
                        : "Konteks: metadata & abstrak"}
                  </p>
                </div>
              </div>
              {chatMessages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setChatMessages([]);
                    setChatError(null);
                    setCachedPaperChat(paper.paperKey, {
                      messages: [],
                      usedFullText: chatUsedFullText,
                    });
                  }}
                  className="rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition-colors hover:border-accent-soft/45 hover:text-heading"
                >
                  Reset chat
                </button>
              )}
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto pr-1">
              {chatMessages.length === 0 && (
                <div className="rounded-xl border border-line bg-surface p-5">
                  <p className="text-xs font-medium text-ink-body">
                    Ajukan pertanyaan apa saja tentang metode, temuan, sampel,
                    atau keterbatasan jurnal ini:
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {CHAT_STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendChatMessage(prompt)}
                        className="btn-tactile rounded-lg border border-line-strong bg-elevated px-3 py-1.5 text-left text-xs text-ink-strong hover:border-accent-soft/45 hover:text-heading"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {chatMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${
                    msg.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-accent text-white shadow-sm"
                        : "border border-line bg-surface text-ink-strong"
                    }`}
                  >
                    <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold opacity-80">
                      {msg.role === "assistant" ? (
                        <>
                          <FileText className="h-3 w-3 text-accent-soft" />
                          <span className="text-accent-tint">SmartSari</span>
                        </>
                      ) : (
                        <span>Anda</span>
                      )}
                    </div>
                    {msg.role === "assistant" ? (
                      <MarkdownView content={msg.content} fontSize="sm" />
                    ) : (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    )}
                    {msg.role === "assistant" && (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(msg.content);
                          setCopiedChatIdx(idx);
                          setTimeout(() => setCopiedChatIdx(null), 1500);
                        }}
                        className="mt-2 inline-flex items-center gap-1 text-[11px] text-ink-secondary hover:text-accent-soft"
                      >
                        {copiedChatIdx === idx ? (
                          <>
                            <Check className="h-3 w-3 text-ok" />
                            Tersalin
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Salin jawaban
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {chatLoading && (
                <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-xs text-accent-soft">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Membaca isi jurnal &amp; menyusun jawaban...
                </div>
              )}

              {chatError && (
                <div className="flex items-center gap-2 rounded-xl border border-danger/35 bg-danger/10 px-4 py-3 text-xs text-danger-soft">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{chatError}</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendChatMessage(chatInput);
              }}
              className="mt-3 flex items-center gap-2 rounded-xl border border-line-strong bg-surface p-1.5 pl-3.5 focus-within:border-accent-soft"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Tanyakan metode, hasil, atau rincian isi jurnal..."
                className="min-w-0 flex-1 bg-transparent text-base text-heading placeholder:text-ink-muted focus:outline-none sm:text-sm"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="btn-tactile inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-white hover:bg-accent-hover disabled:opacity-50"
                aria-label="Kirim pertanyaan"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </section>

        {/* Highlights & Notes Pane */}
        <section
          className={`min-h-0 flex-1 flex-col bg-canvas ${
            mobileTab === "notes" ? "flex" : "hidden"
          } ${desktopView === "notes" ? "lg:flex" : "lg:hidden"}`}
        >
          <div className="mx-auto flex h-full w-full max-w-3xl flex-col gap-4 overflow-y-auto px-4 py-5 sm:px-8">
            <form
              onSubmit={handleSaveHighlight}
              className="space-y-3 rounded-xl border border-line-strong bg-surface p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="highlight-quote-input"
                  className="text-xs font-semibold text-heading"
                >
                  Simpan Kutipan / Stabilo
                </label>
                <button
                  type="button"
                  onClick={handleCaptureSelection}
                  className="btn-tactile rounded-lg border border-line-strong bg-canvas px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:border-accent-soft/45 hover:text-heading"
                >
                  Tangkap Teks Terpilih
                </button>
              </div>
              <textarea
                id="highlight-quote-input"
                rows={3}
                value={highlightText}
                onChange={(e) => setHighlightText(e.target.value)}
                placeholder="Tempel atau tangkap kalimat penting dari jurnal di sini..."
                className="w-full rounded-lg border border-line-strong bg-canvas p-2.5 text-base text-ink placeholder:text-ink-muted focus:border-accent-soft focus:outline-none sm:text-xs"
              />
              <div className="grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap sm:items-center">
                {(
                  [
                    { id: "temuan", label: "Temuan" },
                    { id: "metode", label: "Metode" },
                    { id: "kutipan", label: "Kutipan" },
                    { id: "catatan", label: "Catatan" },
                  ] as Array<{ id: HighlightTag; label: string }>
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setHighlightTag(t.id)}
                    className={`min-h-[34px] rounded-md px-2 py-1 text-center text-xs font-medium transition-colors sm:px-2.5 ${
                      highlightTag === t.id
                        ? "bg-accent text-white"
                        : "border border-line-strong bg-canvas text-ink-secondary hover:text-heading"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={highlightNote}
                  onChange={(e) => setHighlightNote(e.target.value)}
                  placeholder="Catatan singkat (opsional)..."
                  className="min-h-[38px] w-full flex-1 rounded-lg border border-line bg-canvas px-3 py-1.5 text-base text-ink placeholder:text-ink-muted focus:border-accent-soft focus:outline-none sm:text-xs"
                />
                <button
                  type="submit"
                  disabled={!highlightText.trim()}
                  className="btn-tactile inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-50 sm:w-auto"
                >
                  <Highlighter aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Simpan Stabilo</span>
                </button>
              </div>
            </form>

            {highlights.length === 0 ? (
              <div className="rounded-xl border border-line bg-surface p-6 text-center">
                <Highlighter aria-hidden="true" className="mx-auto h-6 w-6 text-accent-soft" />
                <p className="mt-2 text-sm font-semibold text-heading">
                  Belum ada stabilo tersimpan
                </p>
                <p className="mt-1 text-xs text-ink-secondary">
                  Blok teks di panel terjemahan lalu klik &ldquo;Tangkap Teks Terpilih&rdquo;, atau tempel kutipan penting dari PDF.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-heading">
                    Daftar Stabilo ({highlights.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const author = paper.authors[0] || "Anonim";
                      const yr = paper.year || "t.t.";
                      const all = highlights
                        .map((h) => `[${h.tag.toUpperCase()}] "${h.text}" (${author}, ${yr})${h.note ? `\nCatatan: ${h.note}` : ""}`)
                        .join("\n\n");
                      void navigator.clipboard.writeText(all);
                      setCopiedAllHighlights(true);
                      setTimeout(() => setCopiedAllHighlights(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:text-heading"
                  >
                    {copiedAllHighlights ? (
                      <>
                        <Check aria-hidden="true" className="h-3 w-3 text-ok" />
                        <span className="text-ok">Semua Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy aria-hidden="true" className="h-3 w-3" />
                        <span>Salin Semua</span>
                      </>
                    )}
                  </button>
                </div>

                {highlights.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border border-line bg-surface p-3.5"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="rounded-md bg-accent/15 px-2 py-0.5 text-xs font-semibold capitalize text-accent-soft">
                        {h.tag}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const author = paper.authors[0] || "Anonim";
                            const yr = paper.year || "t.t.";
                            void navigator.clipboard.writeText(`"${h.text}" (${author}, ${yr})`);
                            setCopiedHighlightId(h.id);
                            setTimeout(() => setCopiedHighlightId(null), 1600);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-line bg-canvas px-2 py-1 text-[11px] text-ink-secondary hover:text-heading"
                        >
                          {copiedHighlightId === h.id ? (
                            <>
                              <Check aria-hidden="true" className="h-3 w-3 text-ok" />
                              <span className="text-ok">Tersalin</span>
                            </>
                          ) : (
                            <>
                              <Copy aria-hidden="true" className="h-3 w-3" />
                              <span>Salin Kutipan</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          aria-label="Hapus stabilo"
                          onClick={() => handleDeleteHighlight(h.id)}
                          className="rounded-md p-1 text-ink-muted hover:text-danger"
                        >
                          <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed text-ink-strong">
                      &ldquo;{h.text}&rdquo;
                    </p>
                    {h.note && (
                      <p className="mt-1.5 text-[11px] text-ink-secondary">
                        Catatan: {h.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
