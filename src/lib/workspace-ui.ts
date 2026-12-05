import { TIER_PRIORITY_ORDER, type JournalTier, type SearchSource } from "@/lib/types";

export type TierPresetId = "all" | "q1" | "q1_q2" | "q1_q4" | "sinta";

export const TIER_PRESETS: Array<{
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

export const ALL_SOURCES: Array<{ id: SearchSource; label: string }> = [
  { id: "openalex", label: "OpenAlex" },
  { id: "europepmc", label: "Europe PMC" },
  { id: "crossref", label: "Crossref" },
];

export const RANK_SECTION_META: Record<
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

export const STARTER_SUGGESTIONS = [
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

export const BOOK_STARTER_SUGGESTIONS = [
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

export const MODE_BADGE: Record<string, string> = {
  clean: "Teks Utuh",
  translate_id: "Terjemahan Indonesia",
  summary_id: "Ringkasan Poin",
};

export function formatRelativeAge(iso: string, now: number): string {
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

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function parseFilenameFromHeader(
  header: string | null,
  fallback: string
): string {
  if (!header) return fallback;
  const match = header.match(/filename="?([^"]+)"?/i);
  return match?.[1] || fallback;
}
