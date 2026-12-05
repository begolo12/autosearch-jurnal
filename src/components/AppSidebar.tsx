"use client";

import {
  Bookmark,
  FileText,
  HelpCircle,
  History,
  Loader2,
  LogOut,
  Moon,
  Search,
  Settings,
  Sun,
  Upload,
  User,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { PwaRegistrar } from "@/components/PwaRegistrar";

export type SidebarTab = "search" | "bookmarks" | "conversions" | "history" | "guide";

interface AppSidebarProps {
  activeTab: SidebarTab;
  bookmarksCount: number;
  conversionsCount: number;
  uploadingPdf: boolean;
  authUser: { name: string } | null;
  resolvedTheme: "dark" | "light";
  onResetHome: () => void;
  onOpenTab: (tab: SidebarTab) => void;
  onOpenGuide: () => void;
  onUploadPdf: () => void;
  onLogout: () => void;
  onOpenAccount: () => void;
  onOpenAuth: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

/**
 * Sidebar navigasi desktop: satu tempat untuk semua tujuan.
 * Mobile tetap memakai bottom nav (MobileAppShell), jadi komponen ini `hidden` di bawah md.
 */
export function AppSidebar({
  activeTab,
  bookmarksCount,
  conversionsCount,
  uploadingPdf,
  authUser,
  resolvedTheme,
  onResetHome,
  onOpenTab,
  onOpenGuide,
  onUploadPdf,
  onLogout,
  onOpenAccount,
  onOpenAuth,
  onToggleTheme,
  onOpenSettings,
}: AppSidebarProps) {
  const navItemClass = (active: boolean) =>
    `flex min-h-[44px] w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-3 text-[14px] transition-colors ${
      active
        ? "bg-accent/12 font-semibold text-heading"
        : "font-medium text-ink-secondary hover:bg-elevated hover:text-heading"
    }`;
  const navIconClass = (active: boolean) =>
    `h-4 w-4 shrink-0 ${active ? "text-accent-soft" : "text-ink-muted"}`;

  return (
    <aside className="fixed left-0 top-0 z-40 hidden h-screen w-56 flex-col border-r border-line bg-surface md:flex">
      <div className="flex h-14 shrink-0 items-center border-b border-line px-4">
        <button
          type="button"
          onClick={onResetHome}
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
            onClick: onResetHome,
          },
          {
            key: "bookmarks" as const,
            label: "Tersimpan",
            Icon: Bookmark,
            active: activeTab === "bookmarks",
            onClick: () => onOpenTab("bookmarks"),
            badge: bookmarksCount,
          },
          {
            key: "conversions" as const,
            label: "File Word",
            Icon: FileText,
            active: activeTab === "conversions",
            onClick: () => onOpenTab("conversions"),
            badge: conversionsCount,
          },
          {
            key: "history" as const,
            label: "Riwayat",
            Icon: History,
            active: activeTab === "history",
            onClick: () => onOpenTab("history"),
          },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            aria-current={item.active ? "page" : undefined}
            onClick={item.onClick}
            className={`mb-0.5 ${navItemClass(item.active)}`}
          >
            <item.Icon aria-hidden="true" className={navIconClass(item.active)} />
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
          onClick={onOpenGuide}
          className={navItemClass(activeTab === "guide")}
        >
          <HelpCircle aria-hidden="true" className={navIconClass(activeTab === "guide")} />
          <span>Panduan &amp; Istilah</span>
        </button>
      </nav>

      <div className="shrink-0 border-t border-line px-3 py-3">
        <button
          type="button"
          disabled={uploadingPdf}
          onClick={onUploadPdf}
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
              onClick={onOpenAccount}
              className="flex min-h-[40px] min-w-0 flex-1 items-center gap-1.5 px-3 text-[13px] font-medium text-heading hover:bg-elevated"
            >
              <User aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-accent-soft" />
              <span className="truncate">{authUser.name}</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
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
            onClick={onOpenAuth}
            className="btn-tactile mt-2 flex min-h-[40px] w-full items-center justify-center whitespace-nowrap rounded-lg bg-accent px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            <span>Masuk</span>
          </button>
        )}

        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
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
            onClick={onOpenSettings}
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
  );
}
