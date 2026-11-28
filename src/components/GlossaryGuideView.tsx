"use client";

import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  FileText,
  HelpCircle,
  Search,
  Sparkles,
  Table2,
  X,
} from "lucide-react";

export type GlossaryCategoryId =
  | "all"
  | "peringkat"
  | "skor"
  | "kutipan"
  | "fitur";

export interface GlossaryEntry {
  id: string;
  term: string;
  aliases: string[];
  category: Exclude<GlossaryCategoryId, "all">;
  categoryLabel: string;
  summary: string;
  whenToUse: string;
}

export const QUICK_GLOSSARY_ITEMS: Array<{
  id: string;
  term: string;
  searchKey: string;
  shortDesc: string;
}> = [
  {
    id: "q-tier",
    term: "Q1 - Q4",
    searchKey: "Q1",
    shortDesc:
      "Peringkat jurnal internasional. Q1 adalah kelompok 25% terbaik dan paling dipercaya.",
  },
  {
    id: "sinta",
    term: "SINTA 1 - 6",
    searchKey: "SINTA",
    shortDesc:
      "Peringkat jurnal resmi Indonesia dari Kemdiktisaintek. SINTA 1 & 2 tertinggi.",
  },
  {
    id: "if",
    term: "Impact Factor (IF)",
    searchKey: "Impact Factor",
    shortDesc:
      "Angka rata-rata seberapa sering artikel di jurnal itu dikutip. Makin tinggi, makin berpengaruh.",
  },
  {
    id: "doi",
    term: "Kode DOI",
    searchKey: "DOI",
    shortDesc:
      "Alamat unik permanen setiap artikel ilmiah (dimulai dengan 10.xxxx). Bisa langsung ditempel di pencarian.",
  },
];

const GLOSSARY_CATEGORIES: Array<{
  id: GlossaryCategoryId;
  label: string;
}> = [
  { id: "all", label: "Semua Istilah" },
  { id: "peringkat", label: "Peringkat Jurnal" },
  { id: "skor", label: "Angka & Skor" },
  { id: "kutipan", label: "Kutipan & File" },
  { id: "fitur", label: "Fitur SmartSari" },
];

export const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    id: "kuartil-q1-q4",
    term: "Q1, Q2, Q3, Q4 (Kuartil Internasional)",
    aliases: ["q1", "q2", "q3", "q4", "kuartil", "terbaik", "sangat baik"],
    category: "peringkat",
    categoryLabel: "Peringkat Jurnal",
    summary:
      "Cara mengelompokkan mutu jurnal internasional menjadi 4 tingkat (masing-masing 25%). Q1 adalah jajaran 25% teratas dunia dengan seleksi paling ketat, lalu Q2, Q3, dan Q4.",
    whenToUse:
      "Pilih Q1 atau Q1-Q2 bila Anda mencari rujukan utama untuk skripsi, tesis, atau penelitian resmi.",
  },
  {
    id: "sinta-1-6",
    term: "SINTA 1 sampai SINTA 6 (Peringkat Nasional)",
    aliases: ["sinta", "nasional", "akreditasi", "sinta1", "sinta2"],
    category: "peringkat",
    categoryLabel: "Peringkat Jurnal",
    summary:
      "Sistem peringkat resmi jurnal ilmiah di Indonesia. SINTA 1 dan SINTA 2 setara kualitas sangat tinggi dan sering dipakai sebagai syarat kelulusan atau publikasi kampus.",
    whenToUse:
      "Pilih filter Nasional (SINTA 1-6) saat membutuhkan penelitian berlatar Indonesia atau berbahasa Indonesia.",
  },
  {
    id: "sumber-pencarian",
    term: "Sumber Pencarian (OpenAlex, Crossref, Europe PMC)",
    aliases: ["openalex", "crossref", "europe pmc", "sumber indeks", "indeks"],
    category: "peringkat",
    categoryLabel: "Peringkat Jurnal",
    summary:
      "Tiga perpustakaan raksasa di internet tempat SmartSari mencari artikel secara bersamaan. OpenAlex mencakup semua bidang ilmu, Crossref mencatat kode resmi jurnal, dan Europe PMC kuat di bidang kesehatan dan biologi.",
    whenToUse:
      "Biarkan ketiganya aktif agar hasil pencarian Anda paling lengkap. Nonaktifkan salah satu hanya bila ingin menyaring bidang khusus.",
  },
  {
    id: "peringatan-keamanan",
    term: "Peringatan Jurnal Perlu Dicek",
    aliases: ["caution", "waspada", "keamanan", "predator", "verifikasi"],
    category: "peringkat",
    categoryLabel: "Peringkat Jurnal",
    summary:
      "Tanda peringatan otomatis bila penerbit jurnal pernah masuk daftar evaluasi ketat, ditarik artikelnya, atau identitas penerbitnya belum lengkap.",
    whenToUse:
      "Bila tanda kuning muncul, periksa ulang nama penerbit dan pembimbing Anda sebelum menjadikannya sumber utama.",
  },
  {
    id: "impact-factor",
    term: "Impact Factor (IF / Skor Dampak)",
    aliases: ["if", "impact factor", "dampak", "berpengaruh"],
    category: "skor",
    categoryLabel: "Angka & Skor",
    summary:
      "Rata-rata berapa kali artikel di sebuah jurnal dikutip oleh peneliti lain dalam dua tahun terakhir. Nilai IF 10 atau 20 berarti jurnal tersebut sangat sering dijadikan acuan.",
    whenToUse:
      "Gunakan urutan Paling Berpengaruh (IF) bila ingin melihat artikel dari jurnal paling bergengsi terlebih dahulu.",
  },
  {
    id: "h-index",
    term: "H-index",
    aliases: ["h-index", "h index", "produktivitas"],
    category: "skor",
    categoryLabel: "Angka & Skor",
    summary:
      "Angka yang menunjukkan konsistensi jurnal atau peneliti. Misalnya H-index 50 artinya ada minimal 50 artikel yang masing-masing sudah dikutip sedikitnya 50 kali.",
    whenToUse:
      "Membantu memastikan jurnal punya rekam jejak panjang, bukan hanya populer sesaat dari satu artikel saja.",
  },
  {
    id: "sitasi-dikutip",
    term: "Sitasi (Jumlah Dikutip)",
    aliases: ["sitasi", "dikutip", "citation", "citations"],
    category: "skor",
    categoryLabel: "Angka & Skor",
    summary:
      "Berapa kali suatu artikel dirujuk dan ditulis kembali di daftar pustaka penelitian orang lain. Semakin banyak dikutip, biasanya penelitian itu dianggap penting di bidangnya.",
    whenToUse:
      "Catatan: artikel baru terbit tahun ini wajar memiliki kutipan lebih sedikit meski isinya sangat relevan.",
  },
  {
    id: "abstrak-ringkasan",
    term: "Abstrak (Ringkasan Awal Artikel)",
    aliases: ["abstrak", "abstract", "ringkasan"],
    category: "kutipan",
    categoryLabel: "Kutipan & File",
    summary:
      "Paragraf singkat di bagian paling atas jurnal yang merangkum tujuan, cara penelitian, hasil utama, dan kesimpulan dalam sekali baca.",
    whenToUse:
      "Klik Terjemahkan ke Indonesia di bawah abstrak untuk mengecek kecocokan artikel sebelum mengunduh seluruh dokumennya.",
  },
  {
    id: "kode-doi",
    term: "DOI (Kode Alamat Permanen Jurnal)",
    aliases: ["doi", "kode doi", "link permanen", "10."],
    category: "kutipan",
    categoryLabel: "Kutipan & File",
    summary:
      "Nomor identitas unik yang tidak pernah berubah untuk satu artikel ilmiah (contoh formatnya: 10.1016/j.compedu.2024.104912).",
    whenToUse:
      "Jika dosen atau teman memberi kode DOI, tempel langsung ke kotak pencarian SmartSari untuk menemukan artikelnya seketika.",
  },
  {
    id: "pdf-gratis",
    term: "PDF Gratis (Akses Terbuka)",
    aliases: ["pdf", "pdf gratis", "open access", "pdf terbuka", "full text"],
    category: "kutipan",
    categoryLabel: "Kutipan & File",
    summary:
      "Penanda bahwa file PDF lengkap dari halaman pertama sampai daftar pustaka dibagikan gratis secara resmi oleh penerbitnya dan bisa langsung dibaca di SmartSari.",
    whenToUse:
      "Aktifkan filter Hanya PDF Gratis bila Anda ingin langsung membaca dan mengunduh file lengkap tanpa terhalang paywall berbayar.",
  },
  {
    id: "format-kutipan-apa-ieee",
    term: "Format Daftar Pustaka (APA 7 & IEEE)",
    aliases: ["apa", "ieee", "kutipan", "daftar pustaka", "chicago", "vancouver"],
    category: "kutipan",
    categoryLabel: "Kutipan & File",
    summary:
      "Aturan penulisan sumber di bagian akhir makalah atau skripsi. APA 7 memakai nama penulis dan tahun (umum di sosial, pendidikan, ekonomi), sedangkan IEEE memakai angka [1] berurutan (umum di teknik dan informatika).",
    whenToUse:
      "Klik tombol Kutipan di kartu artikel, pilih gaya sesuai aturan kampus Anda, lalu tekan Salin Kutipan.",
  },
  {
    id: "file-bib-ris",
    term: "File .bib (BibTeX) dan .ris (Zotero / Mendeley)",
    aliases: ["bib", "bibtex", "ris", "zotero", "mendeley", "impor", "ekspor"],
    category: "kutipan",
    categoryLabel: "Kutipan & File",
    summary:
      "Dua format file kecil khusus untuk memindahkan puluhan daftar bacaan antar aplikasi pengelola referensi. File .ris paling cocok untuk Mendeley Desktop dan Zotero, sedangkan .bib sering dipakai pengguna Overleaf atau LaTeX.",
    whenToUse:
      "Masuk ke tab Tersimpan, lalu gunakan Impor untuk memasukkan koleksi lama Anda, atau Ekspor untuk membawanya ke Mendeley/Zotero.",
  },
  {
    id: "baca-dan-ai",
    term: "Baca & AI (Pembaca, Penerjemah & Tanya Jawab)",
    aliases: ["baca & ai", "terjemahan", "tanya ai", "chat pdf", "intisari", "poin penting"],
    category: "fitur",
    categoryLabel: "Fitur SmartSari",
    summary:
      "Ruang baca bawaan tempat Anda melihat PDF asli berdampingan dengan terjemahan Bahasa Indonesia otomatis, menandai kalimat penting, serta bertanya isi artikel ke asisten AI.",
    whenToUse:
      "Klik judul artikel atau tombol Baca & AI di kartu mana pun untuk mempelajarinya lebih cepat.",
  },
  {
    id: "tabel-perbandingan-ai",
    term: "Tabel Perbandingan AI (Matriks Literatur)",
    aliases: ["matriks", "tabel perbandingan", "bandingkan", "sintesis", "top 5"],
    category: "fitur",
    categoryLabel: "Fitur SmartSari",
    summary:
      "Alat bantu otomatis yang membaca 2 sampai 5 artikel pilihan Anda sekaligus, lalu menyusunnya menjadi satu tabel perbandingan berisi masalah, metode, sampel, hasil, dan saran celah penelitian.",
    whenToUse:
      "Sangat membantu saat menyusun tinjauan pustaka (Bab 2 skripsi) tanpa harus membuka banyak file satu per satu.",
  },
  {
    id: "artikel-terkait",
    term: "Artikel Terkait (Jejaring Kutipan)",
    aliases: ["jejaring", "snowballing", "artikel terkait", "referensi", "network"],
    category: "fitur",
    categoryLabel: "Fitur SmartSari",
    summary:
      "Peta hubungan antarartikel untuk melihat penelitian apa saja yang mengutip artikel ini (penelitian lebih baru) dan daftar referensi apa yang dipakai di dalamnya (penelitian lebih lama).",
    whenToUse:
      "Buka Lainnya -> Artikel Terkait saat Anda menemukan 1 artikel bagus dan ingin mencari artikel lain yang topiknya persis searah.",
  },
  {
    id: "word-dan-rapikan-pustaka",
    term: "Ubah ke Word (.docx) & Rapikan Daftar Pustaka",
    aliases: ["word", "docx", "arsip word", "rapikan", "checker"],
    category: "fitur",
    categoryLabel: "Fitur SmartSari",
    summary:
      "Fitur Unduh / Word mengubah isi, ringkasan, atau terjemahan artikel menjadi file Microsoft Word (.docx) yang rapi. Di tab Tersimpan, tombol Rapikan Daftar Pustaka mengecek kelengkapan penulis, tahun, serta DOI lalu mengekspornya ke Word.",
    whenToUse:
      "Gunakan saat ingin mengedit hasil bacaan di Microsoft Word atau memeriksa daftar pustaka sebelum dikumpulkan.",
  },
];

const STEP_CARDS = [
  {
    step: "Langkah 1",
    title: "Ketik Topik Apa Saja",
    desc: "Cari dengan bahasa Indonesia, bahasa Inggris, nama penulis, atau tempel langsung kode DOI. SmartSari otomatis mengelompokkan hasilnya dari peringkat terbaik.",
    ctaLabel: "Coba cari: ekonomi digital UMKM",
    exampleQuery: "ekonomi digital UMKM",
  },
  {
    step: "Langkah 2",
    title: "Baca & Terjemahkan Otomatis",
    desc: "Klik judul artikel atau tombol Baca & AI. Anda bisa membuka PDF, menerjemahkan isi ke bahasa Indonesia, serta bertanya bagian yang sulit ke AI.",
  },
  {
    step: "Langkah 3",
    title: "Simpan & Bandingkan Artikel",
    desc: "Tekan Simpan untuk memasukkan artikel ke folder tugas atau skripsi. Centang 2 sampai 5 artikel untuk dibuatkan Tabel Perbandingan AI secara otomatis.",
  },
  {
    step: "Langkah 4",
    title: "Daftar Pustaka & File Word",
    desc: "Salin kutipan APA 7 atau IEEE dalam satu klik, rapikan daftar pustaka di tab Tersimpan, atau ubah artikel menjadi file Microsoft Word (.docx).",
  },
];

const FAQ_ITEMS = [
  {
    q: "Apakah saya harus membuat akun untuk memakai SmartSari?",
    a: "Tidak wajib. Anda bisa langsung mencari jurnal, membaca PDF gratis, menyimpan di perangkat ini, dan menyalin kutipan tanpa login. Daftar akun gratis hanya diperlukan bila ingin menyinkronkan folder riset antar perangkat serta menaikkan kuota AI harian dari 3 kali menjadi 100 kali per hari.",
  },
  {
    q: "Kenapa tidak semua artikel memiliki tombol PDF Gratis?",
    a: "Sebagian penerbit jurnal mengunci file lengkap di balik akses berbayar kampus atau langganan. Untuk artikel seperti ini, SmartSari tetap menampilkan ringkasan (abstrak), terjemahan bahasa Indonesia, poin penting AI, serta tautan resmi ke halaman penerbit.",
  },
  {
    q: "Apakah boleh mencari menggunakan bahasa Indonesia?",
    a: "Boleh. Anda bisa mengetik topik berbahasa Indonesia maupun Inggris. Jika hasil masih sedikit pada topik khusus, coba kombinasi istilah Inggris atau lihat saran pencarian otomatis di panel Ringkasan AI.",
  },
  {
    q: "Bagaimana cara memindahkan daftar bacaan dari Zotero atau Mendeley?",
    a: "Dari aplikasi Zotero atau Mendeley di komputer Anda, ekspor koleksi menjadi file berakhiran .ris atau .bib. Setelah itu buka tab Tersimpan di SmartSari lalu klik tombol Impor dan pilih file tersebut.",
  },
];

interface GlossaryGuideViewProps {
  initialQuery?: string;
  onStartSearch: () => void;
  onTryExampleQuery: (query: string) => void;
}

export function GlossaryGuideView({
  initialQuery = "",
  onStartSearch,
  onTryExampleQuery,
}: GlossaryGuideViewProps) {
  const [searchTerm, setSearchTerm] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] =
    useState<GlossaryCategoryId>("all");

  const normalizedQuery = searchTerm.trim().toLowerCase();

  const filteredEntries = GLOSSARY_ENTRIES.filter((entry) => {
    const matchesCategory =
      selectedCategory === "all" || entry.category === selectedCategory;
    if (!matchesCategory) return false;
    if (!normalizedQuery) return true;
    const haystack = [
      entry.term,
      entry.categoryLabel,
      entry.summary,
      entry.whenToUse,
      ...entry.aliases,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  return (
    <section className="lg:grid lg:grid-cols-[248px_minmax(0,1fr)] lg:items-start lg:gap-8">
      {/* Desktop Left Navigation & Category Filter Rail */}
      <aside className="hidden space-y-6 lg:sticky lg:top-[80px] lg:block">
        <div className="rounded-xl border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold text-heading">
            Baru di SmartSari?
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
            Anda tidak perlu hafal semua istilah akademik untuk mulai mencari
            jurnal yang tepat.
          </p>
          <button
            type="button"
            onClick={onStartSearch}
            className="btn-tactile mt-3 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-hover"
          >
            <Search aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Mulai Cari Jurnal</span>
          </button>
        </div>

        <nav aria-label="Bagian halaman panduan" className="space-y-1">
          <h2 className="mb-2 px-2 text-xs font-semibold text-heading">
            Lompat ke Bagian
          </h2>
          <a
            href="#panduan-langkah"
            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-ink-body hover:bg-elevated hover:text-heading active:scale-[0.98]"
          >
            <Sparkles aria-hidden="true" className="h-3.5 w-3.5 text-accent-soft" />
            <span>Cara Pakai (4 Langkah)</span>
          </a>
          <a
            href="#panduan-kamus"
            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-ink-body hover:bg-elevated hover:text-heading active:scale-[0.98]"
          >
            <BookOpen aria-hidden="true" className="h-3.5 w-3.5 text-accent-soft" />
            <span>Kamus Istilah ({GLOSSARY_ENTRIES.length})</span>
          </a>
          <a
            href="#panduan-faq"
            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-ink-body hover:bg-elevated hover:text-heading active:scale-[0.98]"
          >
            <HelpCircle aria-hidden="true" className="h-3.5 w-3.5 text-accent-soft" />
            <span>Pertanyaan Umum</span>
          </a>
        </nav>

        <div className="border-t border-line pt-4">
          <h2 className="mb-2 px-2 text-xs font-semibold text-heading">
            Kelompok Istilah
          </h2>
          <div className="space-y-0.5">
            {GLOSSARY_CATEGORIES.map((cat) => {
              const count =
                cat.id === "all"
                  ? GLOSSARY_ENTRIES.length
                  : GLOSSARY_ENTRIES.filter((item) => item.category === cat.id)
                      .length;
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors ${
                    active
                      ? "bg-accent/10 font-semibold text-accent-soft"
                      : "text-ink-body hover:bg-elevated hover:text-heading"
                  }`}
                >
                  <span>{cat.label}</span>
                  <span className="tabular-nums text-xs text-ink-muted">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="min-w-0 space-y-8">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
          <div>
            <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-heading sm:text-[26px]">
              Panduan &amp; Kamus Istilah
            </h1>
            <p className="mt-1.5 max-w-[70ch] text-[15px] leading-[1.6] text-ink-secondary">
              Penjelasan singkat cara menggunakan SmartSari serta arti istilah
              dunia jurnal seperti Q1, SINTA, Impact Factor, dan DOI dalam
              bahasa sehari-hari.
            </p>
          </div>

          <button
            type="button"
            onClick={onStartSearch}
            className="btn-tactile inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-4 text-xs font-semibold text-white hover:bg-accent-hover lg:hidden"
          >
            <Search aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Mulai Cari Jurnal</span>
          </button>
        </header>

        {/* 4-Step Beginner Workflow */}
        {normalizedQuery === "" && selectedCategory === "all" && (
          <section id="panduan-langkah" className="scroll-mt-24 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-[17px] font-semibold text-heading">
                Cara Pakai SmartSari dalam 4 Langkah
              </h2>
              <span className="text-xs text-ink-muted">
                Cocok untuk pemula sampai peneliti
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {STEP_CARDS.map((card) => (
                <article
                  key={card.step}
                  className="flex flex-col justify-between rounded-xl border border-line bg-surface p-4"
                >
                  <div>
                    <span className="text-xs font-semibold text-accent-soft">
                      {card.step}
                    </span>
                    <h3 className="mt-1 text-[16px] font-semibold leading-snug text-heading">
                      {card.title}
                    </h3>
                    <p className="mt-1.5 text-[14px] leading-[1.55] text-ink-body">
                      {card.desc}
                    </p>
                  </div>

                  {card.exampleQuery && (
                    <button
                      type="button"
                      onClick={() => onTryExampleQuery(card.exampleQuery!)}
                      className="btn-tactile mt-3 inline-flex min-h-[34px] items-center gap-1 self-start rounded-lg border border-accent/35 bg-accent/10 px-3 py-1 text-xs font-semibold text-accent-soft hover:bg-accent/15"
                    >
                      <span>{card.ctaLabel}</span>
                      <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Searchable Plain-Language Glossary */}
        <section id="panduan-kamus" className="scroll-mt-24 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-[17px] font-semibold text-heading">
                Kamus Istilah Jurnal &amp; Fitur
              </h2>
              <p className="text-[13.5px] text-ink-secondary">
                Menampilkan {filteredEntries.length} dari{" "}
                {GLOSSARY_ENTRIES.length} istilah dalam bahasa sederhana.
              </p>
            </div>

            <div className="relative w-full sm:w-80">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              />
              <input
                id="glossary-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Cari istilah, mis. Q1, SINTA, DOI, RIS..."
                className="min-h-[42px] w-full rounded-xl border border-line-strong bg-surface py-2 pl-9 pr-9 text-sm text-heading placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              {searchTerm.trim().length > 0 && (
                <button
                  type="button"
                  aria-label="Hapus kata pencarian kamus"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted hover:bg-elevated hover:text-heading"
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Mobile & Tablet Category Chips */}
          <div className="-mx-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar px-4 pb-0.5 lg:hidden">
            {GLOSSARY_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition-colors ${
                    active
                      ? "border-accent bg-accent/12 font-semibold text-accent-soft"
                      : "border-line-strong bg-surface text-ink-secondary hover:text-heading"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {filteredEntries.length === 0 ? (
            <div className="rounded-xl border border-line bg-surface p-8 text-center">
              <p className="text-base font-semibold text-heading">
                Istilah &ldquo;{searchTerm}&rdquo; belum ditemukan
              </p>
              <p className="mt-1 text-sm text-ink-secondary">
                Coba kata kunci lain seperti Q1, SINTA, DOI, PDF, BibTeX, atau
                tampilkan seluruh daftar istilah.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setSelectedCategory("all");
                }}
                className="btn-tactile mt-4 inline-flex min-h-[38px] items-center rounded-lg border border-line-strong bg-elevated px-4 text-xs font-semibold text-heading hover:border-accent"
              >
                Tampilkan semua istilah
              </button>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {filteredEntries.map((entry) => (
                <article
                  key={entry.id}
                  className="rounded-xl border border-line bg-surface p-4 transition-colors hover:border-line-hover"
                >
                  <span className="text-xs font-semibold text-accent-soft">
                    {entry.categoryLabel}
                  </span>
                  <h3 className="mt-1 text-[16px] font-semibold leading-snug text-heading">
                    {entry.term}
                  </h3>
                  <p className="mt-1.5 text-[14.5px] leading-[1.6] text-ink-body">
                    {entry.summary}
                  </p>
                  <p className="mt-2.5 rounded-lg bg-elevated/70 px-3 py-2 text-[13px] leading-relaxed text-ink-secondary">
                    <strong className="font-semibold text-heading">
                      Tips:
                    </strong>{" "}
                    {entry.whenToUse}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Frequently Asked Questions */}
        <section id="panduan-faq" className="scroll-mt-24 space-y-3">
          <div className="flex items-center gap-2">
            <FileText
              aria-hidden="true"
              className="h-4 w-4 text-accent-soft"
            />
            <h2 className="text-[17px] font-semibold text-heading">
              Pertanyaan yang Sering Ditanyakan
            </h2>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {FAQ_ITEMS.map((item) => (
              <div
                key={item.q}
                className="rounded-xl border border-line bg-surface p-4"
              >
                <h3 className="text-[15px] font-semibold leading-snug text-heading">
                  {item.q}
                </h3>
                <p className="mt-1.5 text-[14px] leading-[1.6] text-ink-body">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-strong bg-surface p-4">
          <div className="flex items-center gap-2.5">
            <Table2 aria-hidden="true" className="h-4 w-4 shrink-0 text-accent-soft" />
            <p className="text-sm text-ink-body">
              Sudah paham istilahnya? Langsung coba cari topik tugas atau
              skripsi Anda sekarang.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartSearch}
            className="btn-tactile inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-4 text-xs font-semibold text-white hover:bg-accent-hover"
          >
            <Search aria-hidden="true" className="h-3.5 w-3.5" />
            <span>Kembali ke Pencarian</span>
          </button>
        </div>
      </div>
    </section>
  );
}
