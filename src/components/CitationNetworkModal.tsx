"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  BookmarkCheck,
  BookOpenText,
  ChevronRight,
  ExternalLink,
  FileDown,
  GitBranch,
  Loader2,
  Search,
  Table2,
  X,
} from "lucide-react";
import { exportCitationsBib } from "@/lib/citation";
import { getCachedNetwork, setCachedNetwork } from "@/lib/local-cache";
import { useDialogA11y } from "@/lib/use-dialog-a11y";
import { useBodyScrollLock } from "@/lib/use-scroll-lock";
import type { CitationNetworkResponse, JournalPaper } from "@/lib/types";
import { getSafeHttpUrl } from "@/lib/url";

interface CitationNetworkModalProps {
  initialPaper: JournalPaper;
  initialTrail?: JournalPaper[];
  initialTab?: NetworkTab;
  bookmarkedKeys: Set<string>;
  onStateChange?: (state: {
    trail: JournalPaper[];
    activeTab: NetworkTab;
  }) => void;
  onClose: () => void;
  onToggleBookmark: (paper: JournalPaper) => Promise<void>;
  onOpenReader: (paper: JournalPaper, autoTranslate?: boolean) => void;
  onBuildMatrix: (papers: JournalPaper[]) => Promise<void>;
}

type NetworkTab = "citing" | "references" | "related";

export function CitationNetworkModal({
  initialPaper,
  initialTrail,
  initialTab,
  bookmarkedKeys,
  onStateChange,
  onClose,
  onToggleBookmark,
  onOpenReader,
  onBuildMatrix,
}: CitationNetworkModalProps) {
  useBodyScrollLock(true);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogA11y(dialogRef, onClose);
  const [trail, setTrail] = useState<JournalPaper[]>(
    initialTrail && initialTrail.length > 0 ? initialTrail : [initialPaper]
  );
  const activeSeed = trail[trail.length - 1];

  const [activeTab, setActiveTab] = useState<NetworkTab>(
    initialTab ?? "citing"
  );
  const [showGraph, setShowGraph] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [network, setNetwork] = useState<CitationNetworkResponse | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [buildingMatrix, setBuildingMatrix] = useState(false);
  const [networkFilter, setNetworkFilter] = useState("");

  useEffect(() => {
    onStateChange?.({ trail, activeTab });
  }, [trail, activeTab, onStateChange]);

  useEffect(() => {
    let active = true;
    const cacheKey = (activeSeed.doi || activeSeed.title).toLowerCase().trim();

    queueMicrotask(() => {
      if (!active) return;
      setError(null);
      setHoveredKey(null);

      const cached = getCachedNetwork(cacheKey);
      if (cached) {
        setNetwork(cached);
        setLoading(false);
        if (cached.citing.length === 0 && cached.references.length > 0) {
          setActiveTab("references");
        } else if (
          cached.citing.length === 0 &&
          cached.references.length === 0 &&
          cached.related.length > 0
        ) {
          setActiveTab("related");
        }
        return;
      }

      setLoading(true);
      const params = new URLSearchParams({ title: activeSeed.title });
      if (activeSeed.doi) params.set("doi", activeSeed.doi);

      fetch(`/api/network?${params.toString()}`)
        .then(async (res) => {
          const data = (await res.json()) as CitationNetworkResponse & {
            error?: string;
          };
          if (!active) return;
          if (!res.ok) {
            setError(data.error || "Gagal memuat jejaring literatur.");
            return;
          }
          setNetwork(data);
          if (
            data.citing.length > 0 ||
            data.references.length > 0 ||
            data.related.length > 0
          ) {
            setCachedNetwork(cacheKey, data);
          }
          if (data.citing.length === 0 && data.references.length > 0) {
            setActiveTab("references");
          } else if (
            data.citing.length === 0 &&
            data.references.length === 0 &&
            data.related.length > 0
          ) {
            setActiveTab("related");
          }
        })
        .catch(() => {
          if (active)
            setError("Gangguan koneksi saat memuat peta artikel terkait.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });

    return () => {
      active = false;
    };
  }, [activeSeed]);

  const tabPapers = useMemo(() => {
    if (!network) return [];
    if (activeTab === "references") return network.references;
    if (activeTab === "related") return network.related;
    return network.citing;
  }, [network, activeTab]);

  const filteredTabPapers = useMemo(() => {
    const q = networkFilter.trim().toLowerCase();
    if (!q) return tabPapers;
    return tabPapers.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.venue || "").toLowerCase().includes(q)
    );
  }, [tabPapers, networkFilter]);

  const handleExportTabBib = () => {
    if (tabPapers.length === 0) return;
    const content = exportCitationsBib(tabPapers);
    const blob = new Blob([content], {
      type: "application/x-bibtex;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `jejaring-${activeTab}-smartsari.bib`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const graphNodes = useMemo(() => {
    const list = tabPapers.slice(0, 12);
    const cx = 320;
    const cy = 140;
    const rx = 215;
    const ry = 100;

    return list.map((paper, idx) => {
      const angle = (idx / Math.max(1, list.length)) * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(angle) * rx;
      const y = cy + Math.sin(angle) * ry;
      const tier = paper.journalMetrics?.primaryTier;
      const fill =
        tier === "Q1" || tier === "SINTA1"
          ? "var(--accent)"
          : tier === "Q2" || tier === "SINTA2"
            ? "var(--accent-soft)"
            : "var(--ink-faint)";
      const textFill =
        tier === "Q1" || tier === "SINTA1" ? "#FFFFFF" : "var(--svg-node-ink)";
      return { paper, x, y, fill, textFill };
    });
  }, [tabPapers]);

  const hoveredPaper = useMemo(
    () =>
      graphNodes.find((n) => n.paper.paperKey === hoveredKey)?.paper ?? null,
    [graphNodes, hoveredKey]
  );

  const handleMatrixFromTab = async () => {
    if (tabPapers.length === 0 || buildingMatrix) return;
    setBuildingMatrix(true);
    try {
      await onBuildMatrix([activeSeed, ...tabPapers.slice(0, 3)]);
    } finally {
      setBuildingMatrix(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-black/65 p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Artikel Terkait dan Peta Kutipan"
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="animate-modal-in flex h-[100dvh] max-h-[100dvh] w-full max-w-5xl flex-col overflow-hidden bg-surface text-ink shadow-2xl sm:h-auto sm:max-h-[92vh] sm:rounded-2xl sm:border sm:border-line-strong"
      >
        {/* Header */}
        <div className="border-b border-line px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent-soft">
                <GitBranch className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium text-ink-muted">
                  Artikel Terkait
                </span>
                <h2 className="line-clamp-2 text-sm font-semibold leading-snug text-heading sm:truncate sm:text-base">
                  {activeSeed.title}
                </h2>
                <p className="mt-0.5 truncate text-xs text-ink-secondary">
                  {activeSeed.year || "t.t."} ·{" "}
                  {network?.citedByCount !== null && network?.citedByCount !== undefined
                    ? `Dikutip ${network.citedByCount.toLocaleString("id-ID")} kali`
                    : "Telusuri artikel pengutip & daftar pustakanya"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup jejaring literatur"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line-strong bg-elevated text-ink-secondary hover:text-heading sm:h-9 sm:w-9"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-2.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowGraph((v) => !v)}
              className="btn-tactile min-h-[36px] whitespace-nowrap rounded-lg border border-line-strong bg-elevated px-2.5 py-1.5 text-xs font-medium text-ink-strong hover:border-accent-soft/40 hover:text-heading sm:px-3"
            >
              {showGraph ? (
                <>
                  <span className="sm:hidden">Tutup Peta</span>
                  <span className="hidden sm:inline">Sembunyikan Peta</span>
                </>
              ) : (
                <>
                  <span className="sm:hidden">Peta</span>
                  <span className="hidden sm:inline">Tampilkan Peta</span>
                </>
              )}
            </button>
            {tabPapers.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleExportTabBib}
                  className="btn-tactile inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-elevated px-2.5 py-1.5 text-xs font-medium text-ink-strong hover:border-accent-soft/40 hover:text-heading sm:px-3"
                >
                  <FileDown className="h-3.5 w-3.5 text-accent-soft" />
                  <span>
                    <span className="hidden sm:inline">Ekspor </span>.bib
                  </span>
                </button>
                <button
                  type="button"
                  disabled={buildingMatrix}
                  onClick={() => void handleMatrixFromTab()}
                  className="btn-tactile ml-auto inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-60 sm:ml-0"
                >
                  {buildingMatrix ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Table2 className="h-3.5 w-3.5" />
                  )}
                  Bandingkan ({Math.min(4, 1 + tabPapers.length)})
                </button>
              </>
            )}
          </div>
        </div>

        {/* Snowballing Breadcrumb Trail */}
        {trail.length > 1 && (
          <div className="flex items-center gap-1 overflow-x-auto border-b border-line bg-canvas px-4 py-2 text-[11px] sm:px-5">
            <span className="shrink-0 text-ink-muted">Jejak:</span>
            {trail.map((item, idx) => (
              <div key={item.paperKey} className="flex shrink-0 items-center gap-1">
                {idx > 0 && <ChevronRight className="h-3 w-3 text-ink-faint" />}
                <button
                  type="button"
                  onClick={() => setTrail((prev) => prev.slice(0, idx + 1))}
                  className={`max-w-[180px] truncate rounded px-1.5 py-0.5 ${
                    idx === trail.length - 1
                      ? "bg-accent/20 font-semibold text-accent-tint"
                      : "text-ink-secondary hover:text-heading"
                  }`}
                >
                  {item.title}
                </button>
              </div>
            ))}
          </div>
        )}

        {/* 3-Tab Bar */}
        <div className="grid shrink-0 grid-cols-3 border-b border-line bg-surface">
          {(
            [
              {
                id: "citing",
                label: `Pengutip (${network?.citing.length ?? 0})`,
              },
              {
                id: "references",
                label: `Referensi (${network?.references.length ?? 0})`,
              },
              {
                id: "related",
                label: `Terkait (${network?.related.length ?? 0})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setHoveredKey(null);
              }}
              className={`border-b-2 py-2.5 text-xs font-semibold transition-colors ${
                activeTab === tab.id
                  ? "border-accent text-accent-soft"
                  : "border-transparent text-ink-secondary hover:text-heading"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-14 text-xs text-ink-secondary">
              <Loader2 className="mb-2 h-6 w-6 animate-spin text-accent-soft" />
              Memetakan artikel pengutip, referensi, dan bacaan terkait...
            </div>
          ) : error ? (
            <div className="rounded-xl border border-danger/35 bg-danger/10 p-4 text-center text-xs text-danger-soft">
              {error}
            </div>
          ) : (
            <>
              {/* Interactive Radial SVG Graph */}
              {showGraph && graphNodes.length > 0 && (
                <div className="relative rounded-xl border border-line bg-canvas p-3">
                  <svg
                    viewBox="0 0 640 280"
                    className="h-56 w-full select-none sm:h-64"
                    role="img"
                    aria-label="Graf koneksi sitasi jurnal"
                  >
                    <circle
                      cx={320}
                      cy={140}
                      r={60}
                      fill="none"
                      stroke="var(--border-hairline)"
                      strokeDasharray="3 4"
                    />
                    <circle
                      cx={320}
                      cy={140}
                      r={105}
                      fill="none"
                      stroke="var(--border-hairline)"
                      strokeDasharray="3 4"
                    />
                    {graphNodes.map((node) => (
                      <path
                        key={`edge-${node.paper.paperKey}`}
                        d={`M 320 140 Q ${(320 + node.x) / 2} ${
                          (140 + node.y) / 2 - 14
                        } ${node.x} ${node.y}`}
                        fill="none"
                        stroke={
                          hoveredKey === node.paper.paperKey
                            ? "var(--accent-soft)"
                            : "var(--border-strong)"
                        }
                        strokeWidth={
                          hoveredKey === node.paper.paperKey ? 2 : 1.2
                        }
                      />
                    ))}

                    {/* Center Seed Node */}
                    <circle
                      cx={320}
                      cy={140}
                      r={28}
                      fill="rgba(var(--accent-rgb), 0.16)"
                    />
                    <circle
                      cx={320}
                      cy={140}
                      r={20}
                      fill="var(--accent)"
                      stroke="var(--accent-pale)"
                      strokeWidth={2}
                    />
                    <text
                      x={320}
                      y={144}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="10"
                      fontWeight="700"
                    >
                      UTAMA
                    </text>

                    {/* Orbital Nodes */}
                    {graphNodes.map((node, idx) => {
                      const isHot = hoveredKey === node.paper.paperKey;
                      const activateNode = () => {
                        setHoveredKey(node.paper.paperKey);
                        document
                          .getElementById(`net-${node.paper.paperKey}`)
                          ?.scrollIntoView({
                            behavior: "smooth",
                            block: "nearest",
                          });
                      };
                      return (
                        <g
                          key={node.paper.paperKey}
                          role="button"
                          tabIndex={0}
                          aria-label={`Fokus ke artikel ${idx + 1}: ${node.paper.title}`}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredKey(node.paper.paperKey)}
                          onFocus={() => setHoveredKey(node.paper.paperKey)}
                          onClick={activateNode}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              activateNode();
                            }
                          }}
                        >
                          <circle
                            cx={node.x}
                            cy={node.y}
                            r={isHot ? 14 : 11}
                            fill={node.fill}
                            stroke={isHot ? "var(--accent-pale)" : "var(--bg-main)"}
                            strokeWidth={2}
                          />
                          <text
                            x={node.x}
                            y={node.y + 3.5}
                            textAnchor="middle"
                            fill={node.textFill}
                            fontSize="9"
                            fontWeight="600"
                          >
                            {idx + 1}
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-[11px] text-ink-secondary">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                        Peringkat Terbaik
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-full bg-accent-soft" />
                        Peringkat Sangat Baik
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-full bg-ink-faint" />
                        Lainnya
                      </span>
                    </div>
                    <span className="truncate text-accent-tint">
                      {hoveredPaper
                        ? `${hoveredPaper.journalMetrics?.tierLabel ? `[${hoveredPaper.journalMetrics.tierLabel}] ` : ""}${hoveredPaper.title} (${hoveredPaper.year || "t.t."}${hoveredPaper.citations !== null ? ` · ${hoveredPaper.citations.toLocaleString("id-ID")} sitasi` : ""})`
                        : "Klik atau arahkan ke simpul untuk melihat detail"}
                    </span>
                  </div>
                </div>
              )}

              {tabPapers.length > 3 && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
                  <input
                    type="search"
                    aria-label="Saring artikel terkait berdasarkan judul atau jurnal"
                    value={networkFilter}
                    onChange={(e) => setNetworkFilter(e.target.value)}
                    placeholder="Filter judul atau jurnal..."
                    className="min-h-[44px] sm:min-h-[36px] w-full rounded-xl border border-line-strong bg-canvas py-2 pl-9 pr-3 text-xs text-ink placeholder:text-ink-muted focus:border-accent-soft"
                  />
                </div>
              )}

              {tabPapers.length === 0 ? (
                <div className="rounded-xl border border-line bg-canvas p-6 text-center text-xs text-ink-secondary">
                  Belum ada data {activeTab === "citing" ? "pengutip" : activeTab === "references" ? "referensi" : "bacaan terkait"} yang tercatat untuk artikel ini.
                </div>
              ) : filteredTabPapers.length === 0 ? (
                <div className="rounded-xl border border-line bg-canvas p-6 text-center text-xs text-ink-secondary">
                  Tidak ada artikel yang cocok dengan filter &ldquo;{networkFilter}&rdquo;.
                </div>
              ) : (
                <div className="divide-y divide-line rounded-xl border border-line bg-canvas">
                  {filteredTabPapers.map((p, idx) => {
                    const isSaved = bookmarkedKeys.has(p.paperKey);
                    const isHot = hoveredKey === p.paperKey;
                    return (
                      <div
                        key={p.paperKey}
                        id={`net-${p.paperKey}`}
                        onMouseEnter={() => setHoveredKey(p.paperKey)}
                        className={`p-4 transition-colors ${
                          isHot ? "bg-surface" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="tabular-nums text-ink-muted">
                              #{idx + 1}
                            </span>
                            {p.journalMetrics && (
                              <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[11px] font-semibold text-accent-soft">
                                {p.journalMetrics.tierLabel}
                              </span>
                            )}
                            {p.year && (
                              <span className="tabular-nums text-ink-secondary">
                                {p.year}
                              </span>
                            )}
                          </div>
                          {p.citations !== null && (
                            <span className="shrink-0 tabular-nums text-[11px] text-ink-muted">
                              Dikutip {p.citations.toLocaleString("id-ID")} kali
                            </span>
                          )}
                        </div>

                        <h3 className="mt-1.5 text-sm font-semibold leading-snug text-heading">
                          {p.title}
                        </h3>
                        {p.venue && (
                          <p className="mt-0.5 truncate text-xs italic text-ink-secondary">
                            {p.venue}
                          </p>
                        )}

                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenReader(p, false)}
                            className="btn-tactile inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-lg bg-accent px-3 py-1 text-xs sm:text-[11px] font-semibold text-white hover:bg-accent-hover"
                          >
                            <BookOpenText aria-hidden="true" className="h-3 w-3" />
                            {p.pdfUrl ? "Baca Artikel" : "Baca Abstrak"}
                          </button>

                          <button
                            type="button"
                            onClick={() => void onToggleBookmark(p)}
                            className={`btn-tactile inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-lg border px-3 py-1 text-xs sm:text-[11px] font-medium ${
                              isSaved
                                ? "border-accent/45 bg-accent/15 text-accent-tint"
                                : "border-line-strong bg-elevated text-ink-strong hover:text-heading"
                            }`}
                          >
                            {isSaved ? (
                              <BookmarkCheck aria-hidden="true" className="h-3 w-3" />
                            ) : (
                              <Bookmark aria-hidden="true" className="h-3 w-3" />
                            )}
                            {isSaved ? "Tersimpan" : "Simpan"}
                          </button>

                          <button
                            type="button"
                            onClick={() => setTrail((prev) => [...prev, p])}
                            className="btn-tactile inline-flex min-h-[44px] sm:min-h-[32px] items-center gap-1 rounded-lg border border-line-strong bg-elevated px-3 py-1 text-xs sm:text-[11px] font-medium text-accent-soft hover:border-accent-soft/45"
                          >
                            <GitBranch aria-hidden="true" className="h-3 w-3" />
                            Telusuri Jejaring
                          </button>

                          {getSafeHttpUrl(p.landingUrl) && (
                            <a
                              href={getSafeHttpUrl(p.landingUrl)!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ml-auto inline-flex items-center gap-1 text-[11px] text-ink-secondary hover:text-heading"
                            >
                              Sumber <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
