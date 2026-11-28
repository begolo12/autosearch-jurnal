"use client";

import { useEffect } from "react";
import {
  ArrowLeft,
  Bookmark,
  Check,
  FileText,
  HelpCircle,
  History,
  Loader2,
  Search,
  Settings,
  SlidersHorizontal,
  Upload,
  User,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { PwaRegistrar } from "@/components/PwaRegistrar";
import { useBodyScrollLock } from "@/lib/use-scroll-lock";
import type {
  AuthUser,
  JournalTier,
  SearchSource,
  SortOption,
} from "@/lib/types";

export type MobileActiveTab =
  | "search"
  | "bookmarks"
  | "conversions"
  | "history"
  | "guide";

interface MobileTopBarProps {
  activeTab: MobileActiveTab;
  isLanding: boolean;
  query: string;
  onQueryChange: (val: string) => void;
  onSubmitSearch: () => void;
  onResetHome: () => void;
  activeFilterCount: number;
  onOpenFilterSheet: () => void;
  uploadingPdf: boolean;
  onTriggerUploadPdf: () => void;
  authUser: AuthUser | null;
  onOpenAccount: () => void;
  onOpenAuth: () => void;
  onOpenGuide: () => void;
  bookmarksCount: number;
  conversionsCount: number;
  historyCount: number;
}

export function MobileTopBar({
  activeTab,
  isLanding,
  query,
  onQueryChange,
  onSubmitSearch,
  onResetHome,
  activeFilterCount,
  onOpenFilterSheet,
  uploadingPdf,
  onTriggerUploadPdf,
  authUser,
  onOpenAccount,
  onOpenAuth,
  onOpenGuide,
  bookmarksCount,
  conversionsCount,
  historyCount,
}: MobileTopBarProps) {
  if (activeTab === "search" && !isLanding) {
    return (
      <header className="sticky top-0 z-20 flex h-14 items-center gap-1.5 border-b border-line bg-surface px-2 md:hidden">
        <button
          type="button"
          onClick={onResetHome}
          aria-label="Kembali ke beranda"
          className="btn-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-secondary hover:bg-elevated hover:text-heading"
        >
          <ArrowLeft aria-hidden="true" className="h-5 w-5" />
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmitSearch();
          }}
          className="flex h-10 min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-line-strong bg-elevated px-2.5 focus-within:border-accent"
        >
          <Search aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Cari topik atau judul..."
            className="search-pill-input min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-ink-muted"
          />
          {query.trim().length > 0 && (
            <button
              type="button"
              aria-label="Bersihkan pencarian"
              onClick={() => onQueryChange("")}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:text-heading"
            >
              <X aria-hidden="true" className="h-3.5 w-3.5" />
            </button>
          )}
        </form>

        <button
          type="button"
          onClick={onOpenFilterSheet}
          aria-label="Buka filter dan urutan"
          className={`btn-tactile relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg transition-colors ${
            activeFilterCount > 0
              ? "bg-accent/12 text-accent-soft"
              : "text-ink-secondary hover:bg-elevated hover:text-heading"
          }`}
        >
          <SlidersHorizontal aria-hidden="true" className="h-4.5 w-4.5" />
          {activeFilterCount > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 tabular-nums text-[9px] font-bold text-white">
              {activeFilterCount}
            </span>
          )}
        </button>
      </header>
    );
  }

  const sectionMeta =
    activeTab === "bookmarks"
      ? { title: "Tersimpan", count: bookmarksCount, showActions: true }
      : activeTab === "conversions"
        ? { title: "File Word", count: conversionsCount, showActions: false }
        : activeTab === "history"
          ? { title: "Riwayat", count: historyCount, showActions: false }
          : activeTab === "guide"
            ? { title: "Panduan & Kamus", count: null, showActions: false }
            : null;

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-line bg-surface px-4 md:hidden">
      {sectionMeta ? (
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-[18px] font-semibold tracking-tight text-heading">
            {sectionMeta.title}
          </span>
          {sectionMeta.count !== null && (
            <span className="tabular-nums text-sm font-medium text-ink-muted">
              {sectionMeta.count}
            </span>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={onResetHome}
          className="-ml-1.5 flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-1.5"
        >
          <BrandMark className="h-5.5 w-5.5 shrink-0 text-accent" />
          <span className="text-[18px] font-semibold tracking-[-0.02em] text-heading">
            SmartSari
          </span>
        </button>
      )}

      <div className="flex shrink-0 items-center gap-1.5">
        <PwaRegistrar />
        {activeTab === "guide" ? (
          <button
            type="button"
            onClick={onResetHome}
            className="btn-tactile inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-hover"
          >
            <Search aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Cari Jurnal</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenGuide}
            aria-label="Buka Panduan dan Kamus Istilah"
            title="Panduan & Kamus"
            className={`btn-tactile inline-flex min-h-[40px] items-center justify-center whitespace-nowrap rounded-lg border border-line-strong bg-surface text-xs font-medium text-ink-strong hover:bg-elevated ${
              sectionMeta && !sectionMeta.showActions ? "gap-1.5 px-3" : "w-10"
            }`}
          >
            <HelpCircle aria-hidden="true" className="h-4 w-4 text-accent-soft" />
            {sectionMeta && !sectionMeta.showActions && <span>Panduan</span>}
          </button>
        )}

        {(!sectionMeta || sectionMeta.showActions) && (
          <button
            type="button"
            disabled={uploadingPdf}
            onClick={onTriggerUploadPdf}
            aria-label="Upload PDF pribadi"
            className="btn-tactile inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 text-xs font-medium text-ink-strong hover:bg-elevated disabled:opacity-60"
          >
            {uploadingPdf ? (
              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-accent-soft" />
            ) : (
              <Upload aria-hidden="true" className="h-3.5 w-3.5 text-ink-secondary" />
            )}
            <span>PDF</span>
          </button>
        )}

        {!sectionMeta &&
          (authUser ? (
            <button
              type="button"
              onClick={onOpenAccount}
              aria-label={`Akun ${authUser.name}`}
              title={authUser.name}
              className="btn-tactile inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line-strong bg-surface text-heading hover:bg-elevated"
            >
              <User aria-hidden="true" className="h-4 w-4 text-accent-soft" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="btn-tactile inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 text-xs font-semibold text-heading hover:bg-elevated"
            >
              <span>Masuk</span>
            </button>
          ))}
      </div>
    </header>
  );
}

interface MobileBottomNavProps {
  activeTab: MobileActiveTab;
  settingsOpen: boolean;
  bookmarksCount: number;
  conversionsCount: number;
  onSelectTab: (tab: MobileActiveTab) => void;
  onOpenSettings: () => void;
}

export function MobileBottomNav({
  activeTab,
  settingsOpen,
  bookmarksCount,
  conversionsCount,
  onSelectTab,
  onOpenSettings,
}: MobileBottomNavProps) {
  const navItems: Array<{
    id: MobileActiveTab | "settings";
    label: string;
    Icon: typeof Search;
    badge?: number;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      id: "search",
      label: "Cari",
      Icon: Search,
      active: activeTab === "search" && !settingsOpen,
      onClick: () => onSelectTab("search"),
    },
    {
      id: "bookmarks",
      label: "Simpan",
      Icon: Bookmark,
      badge: bookmarksCount,
      active: activeTab === "bookmarks" && !settingsOpen,
      onClick: () => onSelectTab("bookmarks"),
    },
    {
      id: "conversions",
      label: "Word",
      Icon: FileText,
      badge: conversionsCount,
      active: activeTab === "conversions" && !settingsOpen,
      onClick: () => onSelectTab("conversions"),
    },
    {
      id: "history",
      label: "Riwayat",
      Icon: History,
      active: activeTab === "history" && !settingsOpen,
      onClick: () => onSelectTab("history"),
    },
    {
      id: "settings",
      label: "Setelan",
      Icon: Settings,
      active: settingsOpen,
      onClick: onOpenSettings,
    },
  ];

  return (
    <nav
      aria-label="Navigasi utama seluler"
      className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {navItems.map(({ id, label, Icon, badge, active, onClick }) => (
        <button
          key={id}
          type="button"
          aria-current={active ? "page" : undefined}
          onClick={onClick}
          className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 pt-1 transition-colors ${
            active
              ? "text-accent-soft"
              : "text-ink-secondary hover:text-heading"
          }`}
        >
          {active && (
            <span
              aria-hidden="true"
              className="absolute inset-x-4 top-0 h-[2px] bg-accent"
            />
          )}
          <span className="relative flex h-6 w-8 items-center justify-center">
            <Icon aria-hidden="true" className="h-[19px] w-[19px]" />
            {badge !== undefined && badge > 0 && (
              <span className="absolute -right-1.5 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 tabular-nums text-[9px] font-bold text-white">
                {badge > 99 ? "99+" : badge}
              </span>
            )}
          </span>
          <span
            className={`whitespace-nowrap text-[11px] leading-none ${
              active ? "font-semibold" : "font-medium"
            }`}
          >
            {label}
          </span>
        </button>
      ))}
    </nav>
  );
}

interface MobileFilterSheetProps<TPreset extends string> {
  sort: SortOption;
  tierPreset: TPreset;
  tierPresets: Array<{ id: TPreset; label: string; tiers: JournalTier[] }>;
  pdfOnly: boolean;
  selectedSources: SearchSource[];
  allSources: Array<{ id: SearchSource; label: string }>;
  yearFrom: string;
  resultFilter: string;
  totalPapers: number;
  onChangeSort: (next: SortOption) => void;
  onChangeTier: (next: TPreset) => void;
  onTogglePdfOnly: () => void;
  onToggleSource: (source: SearchSource) => void;
  onChangeYearFrom: (nextYear: string) => void;
  onChangeResultFilter: (val: string) => void;
  onOpenGuide?: (term?: string) => void;
  onResetFilters: () => void;
  onClose: () => void;
}

export function MobileFilterSheet<TPreset extends string>({
  sort,
  tierPreset,
  tierPresets,
  pdfOnly,
  selectedSources,
  allSources,
  yearFrom,
  resultFilter,
  totalPapers,
  onChangeSort,
  onChangeTier,
  onTogglePdfOnly,
  onToggleSource,
  onChangeYearFrom,
  onChangeResultFilter,
  onOpenGuide,
  onResetFilters,
  onClose,
}: MobileFilterSheetProps<TPreset>) {
  useBodyScrollLock(true);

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

  const sortOptions: Array<{ value: SortOption; label: string }> = [
    { value: "relevance", label: "Paling Cocok" },
    { value: "impact", label: "Paling Berpengaruh (IF)" },
    { value: "newest", label: "Paling Baru" },
    { value: "citations", label: "Banyak Dikutip" },
  ];

  const yearOptions = [
    { value: "", label: "Semua Tahun" },
    { value: "2024", label: "Sejak 2024" },
    { value: "2022", label: "Sejak 2022" },
    { value: "2020", label: "Sejak 2020" },
    { value: "2015", label: "Sejak 2015" },
  ];

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end overscroll-contain bg-black/55 md:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Filter dan Urutkan Hasil"
    >
      <div className="animate-sheet-up max-h-[86dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl border-t border-line-strong bg-surface px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 text-ink shadow-floating">
        <div
          aria-hidden="true"
          className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-line-hover"
        />

        <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
          <div>
            <h2 className="text-lg font-semibold text-heading">
              Filter &amp; Urutan
            </h2>
            <p className="text-xs text-ink-secondary">
              Sesuaikan pencarian dan penyaringan hasil
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup filter"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-elevated text-ink-secondary hover:text-heading"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 text-xs">
          {totalPapers > 3 && (
            <div>
              <label
                htmlFor="mobile-result-filter"
                className="mb-1.5 block text-xs font-semibold text-heading"
              >
                Saring Judul atau Penulis
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  id="mobile-result-filter"
                  type="search"
                  value={resultFilter}
                  onChange={(e) => onChangeResultFilter(e.target.value)}
                  placeholder="Ketik kata dalam hasil..."
                  className="min-h-[44px] w-full rounded-xl border border-line-strong bg-canvas py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent"
                />
              </div>
            </div>
          )}

          <div>
            <span className="mb-2 block text-xs font-semibold text-heading">
              Urutkan Hasil
            </span>
            <div className="grid grid-cols-2 gap-2">
              {sortOptions.map((opt) => {
                const active = sort === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeSort(opt.value)}
                    className={`btn-tactile flex min-h-[44px] items-center justify-between whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-medium ${
                      active
                        ? "border-accent bg-accent/12 font-semibold text-accent-soft"
                        : "border-line-strong bg-canvas text-ink-body"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {active && <Check className="h-3.5 w-3.5 text-accent-soft" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-heading">
                Kualitas Jurnal
              </span>
              {onOpenGuide && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenGuide("Q1");
                  }}
                  className="text-[11px] font-medium text-accent-soft hover:underline"
                >
                  Arti Q1 &amp; SINTA?
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {tierPresets.map((preset) => {
                const active = tierPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChangeTier(preset.id)}
                    className={`btn-tactile min-h-[40px] whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-medium ${
                      active
                        ? "border-accent bg-accent text-white"
                        : "border-line-strong bg-canvas text-ink-strong"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={onTogglePdfOnly}
              className={`btn-tactile flex min-h-[46px] w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left ${
                pdfOnly
                  ? "border-ok/40 bg-ok/12 text-ok-soft"
                  : "border-line-strong bg-canvas text-ink-strong"
              }`}
            >
              <div>
                <p className="text-xs font-semibold">Hanya yang Ada PDF Gratis</p>
                <p className="text-[11px] text-ink-secondary">
                  Tampilkan artikel dengan file PDF lengkap siap baca dan unduh
                </p>
              </div>
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                  pdfOnly
                    ? "border-ok bg-ok text-white"
                    : "border-line-strong bg-surface"
                }`}
              >
                {pdfOnly && <Check className="h-3.5 w-3.5" />}
              </span>
            </button>
          </div>

          <div>
            <span className="mb-2 block text-xs font-semibold text-heading">
              Sumber Pencarian
            </span>
            <div className="flex flex-wrap gap-2">
              {allSources.map((src) => {
                const active = selectedSources.includes(src.id);
                return (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => onToggleSource(src.id)}
                    className={`btn-tactile inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-medium ${
                      active
                        ? "border-accent bg-accent/12 text-accent-soft"
                        : "border-line-strong bg-canvas text-ink-secondary"
                    }`}
                  >
                    {active && <Check className="h-3.5 w-3.5" />}
                    <span>{src.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-semibold text-heading">
              Tahun Terbit Minimal
            </span>
            <div className="flex flex-wrap gap-2">
              {yearOptions.map((y) => {
                const active = yearFrom === y.value;
                return (
                  <button
                    key={y.value || "all"}
                    type="button"
                    onClick={() => onChangeYearFrom(y.value)}
                    className={`btn-tactile min-h-[40px] whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-medium ${
                      active
                        ? "border-accent bg-accent/12 font-semibold text-accent-soft"
                        : "border-line-strong bg-canvas text-ink-strong"
                    }`}
                  >
                    {y.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-2.5 border-t border-line pt-4">
          <button
            type="button"
            onClick={onResetFilters}
            className="btn-tactile min-h-[46px] flex-1 rounded-xl border border-line-strong bg-elevated px-4 text-xs font-semibold text-ink-strong hover:text-heading"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile min-h-[46px] flex-[2] rounded-xl bg-accent px-4 text-xs font-semibold text-white hover:bg-accent-hover"
          >
            Terapkan Filter
          </button>
        </div>
      </div>
    </div>
  );
}
