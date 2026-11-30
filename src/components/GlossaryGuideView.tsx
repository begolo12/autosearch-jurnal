"use client";

import { useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";

export type GlossaryCategoryId =
  | "all"
  | "peringkat"
  | "skor"
  | "kutipan"
  | "fitur";

export interface GlossaryEntry {
  id: string;
  term: string;
  subtitle: string;
  aliases: string[];
  category: Exclude<GlossaryCategoryId, "all">;
  categoryLabel: string;
  description: string;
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
      "Peringkat jurnal internasional. Q1 adalah kelompok 25% teratas di bidangnya.",
  },
  {
    id: "sinta",
    term: "SINTA 1 - 6",
    searchKey: "SINTA",
    shortDesc:
      "Peringkat resmi jurnal ilmiah di Indonesia. SINTA 1 dan 2 paling tinggi.",
  },
  {
    id: "if",
    term: "Impact Factor (IF)",
    searchKey: "Impact Factor",
    shortDesc:
      "Rata-rata kutipan per artikel di sebuah jurnal. Makin besar, makin sering dirujuk.",
  },
  {
    id: "doi",
    term: "Kode DOI",
    searchKey: "DOI",
    shortDesc:
      "Alamat unik permanen setiap artikel (dimulai 10.xxxx). Bisa langsung ditempel di pencarian.",
  },
];

const GLOSSARY_CATEGORIES: Array<{
  id: GlossaryCategoryId;
  label: string;
}> = [
  { id: "all", label: "Semua" },
  { id: "peringkat", label: "Peringkat Jurnal" },
  { id: "skor", label: "Angka & Skor" },
  { id: "kutipan", label: "File & Kutipan" },
  { id: "fitur", label: "Alat di SmartSari" },
];

export const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    id: "kuartil-q1-q4",
    term: "Q1, Q2, Q3, Q4",
    subtitle: "Kuartil jurnal internasional",
    aliases: ["q1", "q2", "q3", "q4", "kuartil", "terbaik", "sangat baik"],
    category: "peringkat",
    categoryLabel: "Peringkat Jurnal",
    description:
      "Pengelompokan mutu jurnal internasional menjadi empat tingkat. Q1 berisi 25% jurnal teratas dengan seleksi paling ketat, diikuti Q2, Q3, dan Q4. Untuk rujukan utama skripsi atau tesis, dosen biasanya menganjurkan Q1 dan Q2.",
  },
  {
    id: "sinta-1-6",
    term: "SINTA 1 sampai SINTA 6",
    subtitle: "Akreditasi jurnal nasional",
    aliases: ["sinta", "nasional", "akreditasi", "sinta1", "sinta2"],
    category: "peringkat",
    categoryLabel: "Peringkat Jurnal",
    description:
      "Peringkat resmi jurnal ilmiah di Indonesia dari Kemdiktisaintek, dengan SINTA 1 sebagai tingkat tertinggi dan SINTA 6 sebagai tingkat dasar. Gunakan filter Nasional bila Anda mencari riset berbahasa Indonesia atau studi kasus lokal.",
  },
  {
    id: "sumber-pencarian",
    term: "OpenAlex, Crossref, Europe PMC",
    subtitle: "Sumber pencarian",
    aliases: ["openalex", "crossref", "europe pmc", "sumber indeks", "indeks"],
    category: "peringkat",
    categoryLabel: "Peringkat Jurnal",
    description:
      "Tiga katalog publik tempat SmartSari menarik data artikel secara bersamaan. OpenAlex mencakup lintas disiplin ilmu, Crossref mencatat data penerbit dan DOI resmi, sedangkan Europe PMC kuat di bidang kedokteran dan biologi. Biarkan ketiganya aktif agar hasil tidak terpotong.",
  },
  {
    id: "peringatan-keamanan",
    term: "Jurnal perlu dicek",
    subtitle: "Tanda kehati-hatian",
    aliases: ["caution", "waspada", "keamanan", "predator", "verifikasi", "peringatan"],
    category: "peringkat",
    categoryLabel: "Peringkat Jurnal",
    description:
      "Penanda kuning yang muncul apabila penerbit jurnal pernah masuk daftar evaluasi ketat, artikelnya pernah ditarik, atau data penerbitnya belum lengkap. Sebaiknya periksa ulang nama penerbit sebelum menjadikannya sumber utama.",
  },
  {
    id: "impact-factor",
    term: "Impact Factor (IF)",
    subtitle: "Skor pengaruh jurnal",
    aliases: ["if", "impact factor", "dampak", "berpengaruh"],
    category: "skor",
    categoryLabel: "Angka & Skor",
    description:
      "Rata-rata jumlah kutipan yang diterima artikel di sebuah jurnal dalam dua tahun terakhir. Nilai IF yang besar menandakan jurnal tersebut sering dijadikan acuan peneliti lain, sehingga cocok dijadikan urutan saat mencari literatur paling berpengaruh.",
  },
  {
    id: "h-index",
    term: "H-index",
    subtitle: "Konsistensi pengaruh",
    aliases: ["h-index", "h index", "produktivitas"],
    category: "skor",
    categoryLabel: "Angka & Skor",
    description:
      "Ukuran rekam jejak jurnal atau penulis. H-index 50 berarti ada sedikitnya 50 artikel yang masing-masing sudah dikutip minimal 50 kali. Angka ini membantu membedakan jurnal yang konsisten kuat dengan jurnal yang hanya ramai karena satu artikel.",
  },
  {
    id: "sitasi-dikutip",
    term: "Sitasi",
    subtitle: "Jumlah dikutip",
    aliases: ["sitasi", "dikutip", "citation", "citations"],
    category: "skor",
    categoryLabel: "Angka & Skor",
    description:
      "Berapa kali sebuah artikel ditulis ulang di daftar pustaka penelitian lain. Artikel yang terbit bertahun-tahun lalu umumnya punya angka kutipan lebih tinggi, sementara artikel terbitan tahun ini wajar masih sedikit meski isinya sangat relevan.",
  },
  {
    id: "abstrak-ringkasan",
    term: "Abstrak",
    subtitle: "Ringkasan awal artikel",
    aliases: ["abstrak", "abstract", "ringkasan"],
    category: "kutipan",
    categoryLabel: "File & Kutipan",
    description:
      "Satu paragraf di bagian depan jurnal yang memuat tujuan, metode, hasil, dan kesimpulan penelitian. Anda bisa menerjemahkannya ke bahasa Indonesia langsung di kartu hasil sebelum memutuskan mengunduh file penuhnya.",
  },
  {
    id: "kode-doi",
    term: "Kode DOI",
    subtitle: "Alamat permanen artikel",
    aliases: ["doi", "kode doi", "link permanen", "10."],
    category: "kutipan",
    categoryLabel: "File & Kutipan",
    description:
      "Nomor pengenal unik yang tidak berubah untuk satu artikel ilmiah, misalnya 10.1016/j.compedu.2024.104912. Bila dosen atau teman membagikan kode DOI, tempel langsung di kotak pencarian SmartSari untuk menemukan artikelnya.",
  },
  {
    id: "pdf-gratis",
    term: "PDF Gratis",
    subtitle: "Akses terbuka",
    aliases: ["pdf", "pdf gratis", "open access", "pdf terbuka", "full text"],
    category: "kutipan",
    categoryLabel: "File & Kutipan",
    description:
      "Penanda bahwa naskah PDF utuh dibagikan gratis secara resmi oleh penerbit dan bisa langsung dibaca atau diunduh di SmartSari. Aktifkan filter Hanya yang ada PDF gratis bila Anda ingin menghindari artikel berbayar.",
  },
  {
    id: "format-kutipan-apa-ieee",
    term: "Format APA 7 & IEEE",
    subtitle: "Gaya daftar pustaka",
    aliases: ["apa", "ieee", "kutipan", "daftar pustaka", "chicago", "vancouver"],
    category: "kutipan",
    categoryLabel: "File & Kutipan",
    description:
      "Aturan penulisan sumber di akhir makalah atau skripsi. APA 7 memakai nama penulis dan tahun (umum di sosial, pendidikan, ekonomi, psikologi), sedangkan IEEE memakai nomor berurutan seperti [1] (umum di teknik dan informatika).",
  },
  {
    id: "file-bib-ris",
    term: "File .bib dan .ris",
    subtitle: "Untuk Zotero & Mendeley",
    aliases: ["bib", "bibtex", "ris", "zotero", "mendeley", "impor", "ekspor"],
    category: "kutipan",
    categoryLabel: "File & Kutipan",
    description:
      "Format berkas kecil untuk memindahkan banyak daftar bacaan sekaligus antar aplikasi referensi. Format .ris cocok untuk Mendeley dan Zotero, sedangkan .bib sering dipakai di Overleaf atau LaTeX. Keduanya bisa diimpor maupun diunduh lewat tab Tersimpan.",
  },
  {
    id: "baca-dan-terjemahkan",
    term: "Baca Artikel & Terjemahan",
    subtitle: "Pembaca dalam aplikasi",
    aliases: ["baca artikel", "baca & ai", "terjemahan", "tanya jurnal", "chat pdf", "intisari", "poin penting"],
    category: "fitur",
    categoryLabel: "Alat di SmartSari",
    description:
      "Jendela baca bawaan untuk membuka PDF asli berdampingan dengan terjemahan bahasa Indonesia, menandai kalimat penting, serta menanyakan bagian tertentu dari isi dokumen tanpa berpindah tab.",
  },
  {
    id: "tabel-perbandingan",
    term: "Tabel Perbandingan",
    subtitle: "Membandingkan 2 sampai 5 artikel",
    aliases: ["matriks", "tabel perbandingan", "bandingkan", "sintesis", "top 5"],
    category: "fitur",
    categoryLabel: "Alat di SmartSari",
    description:
      "Menyusun 2 sampai 5 artikel pilihan ke dalam satu tabel berisi masalah, metode, sampel, dan temuan utama. Praktis dipakai saat merangkum penelitian terdahulu untuk tinjauan pustaka.",
  },
  {
    id: "artikel-terkait",
    term: "Artikel Terkait",
    subtitle: "Jejaring referensi",
    aliases: ["jejaring", "snowballing", "artikel terkait", "referensi", "network"],
    category: "fitur",
    categoryLabel: "Alat di SmartSari",
    description:
      "Menampilkan daftar artikel lebih baru yang mengutip jurnal ini sekaligus daftar referensi lebih lama yang dipakai di dalamnya. Berguna saat Anda sudah menemukan satu artikel yang pas dan ingin mencari bacaan lain yang searah.",
  },
  {
    id: "word-dan-perapi-pustaka",
    term: "Ekspor Word & Perapi Pustaka",
    subtitle: "File .docx dan cek kelengkapan",
    aliases: ["word", "docx", "arsip word", "rapikan", "checker"],
    category: "fitur",
    categoryLabel: "Alat di SmartSari",
    description:
      "Tombol Unduh / Word mengubah isi, terjemahan, atau ringkasan artikel menjadi file Microsoft Word (.docx). Di tab Tersimpan, fitur Rapikan Daftar Pustaka mengecek data penulis, tahun, dan DOI yang masih kosong sebelum diekspor ke Word.",
  },
];

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Tulis topik atau DOI",
    desc: "Ketik kata kunci dalam bahasa Indonesia atau Inggris, nama penulis, atau tempel kode DOI langsung di kotak pencarian.",
    exampleQuery: "ekonomi digital UMKM",
    exampleLabel: "Coba cari: ekonomi digital UMKM",
  },
  {
    num: "02",
    title: "Saring lalu buka artikel",
    desc: "Gunakan filter kualitas jurnal atau PDF gratis di sisi kiri, lalu klik judul artikel untuk membaca dokumen dan terjemahannya.",
  },
  {
    num: "03",
    title: "Simpan ke folder",
    desc: "Tekan Simpan untuk mengelompokkan bacaan per bab atau mata kuliah. Centang 2 sampai 5 artikel bila ingin membandingkannya dalam satu tabel.",
  },
  {
    num: "04",
    title: "Ambil kutipan atau Word",
    desc: "Salin format APA 7 atau IEEE dari tombol Kutipan, rapikan daftar pustaka di tab Tersimpan, atau unduh isi artikel sebagai file Word.",
  },
];

const FAQ_ITEMS = [
  {
    q: "Apakah harus daftar akun untuk memakai SmartSari?",
    a: "Tidak wajib. Pencarian jurnal, pembaca PDF gratis, penyimpanan lokal, dan salin kutipan bisa dipakai langsung tanpa masuk. Akun gratis hanya dibutuhkan bila ingin menyinkronkan folder antar perangkat dan menaikkan batas harian fitur ringkasan serta terjemahan dari 3 kali menjadi 100 kali per hari.",
  },
  {
    q: "Kenapa tidak semua artikel punya tombol PDF Gratis?",
    a: "Sebagian penerbit mengunci naskah penuh untuk pelanggan atau kampus tertentu. Untuk artikel tersebut, SmartSari tetap menampilkan abstrak, terjemahan bahasa Indonesia, dan tautan resmi ke halaman penerbit.",
  },
  {
    q: "Apakah bisa mencari dengan bahasa Indonesia?",
    a: "Bisa. Anda bebas mengetik topik berbahasa Indonesia maupun Inggris. Bila hasil pada topik khusus terasa sedikit, coba padukan dengan istilah Inggrisnya.",
  },
  {
    q: "Bagaimana cara memindahkan koleksi dari Zotero atau Mendeley?",
    a: "Ekspor koleksi dari Zotero atau Mendeley menjadi file .ris atau .bib, lalu buka tab Tersimpan di SmartSari dan klik Impor (.bib / .ris) untuk memilih file tersebut.",
  },
];

interface GlossaryGuideViewProps {
  initialQuery?: string;
  onStartSearch: () => void;
  onTryExampleQuery: (query: string) => void;
}

export function GlossaryGuideView({
  initialQuery = "",
  onTryExampleQuery,
}: GlossaryGuideViewProps) {
  const [searchTerm, setSearchTerm] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] =
    useState<GlossaryCategoryId>("all");

  const normalizedQuery = searchTerm.trim().toLowerCase();
  const isFiltered = normalizedQuery !== "" || selectedCategory !== "all";

  const filteredEntries = GLOSSARY_ENTRIES.filter((entry) => {
    const matchesCategory =
      selectedCategory === "all" || entry.category === selectedCategory;
    if (!matchesCategory) return false;
    if (!normalizedQuery) return true;
    const haystack = [
      entry.term,
      entry.subtitle,
      entry.categoryLabel,
      entry.description,
      ...entry.aliases,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const groupedCategories = GLOSSARY_CATEGORIES.filter(
    (c): c is { id: Exclude<GlossaryCategoryId, "all">; label: string } =>
      c.id !== "all"
  );

  return (
    <section className="pb-10 lg:grid lg:grid-cols-[216px_minmax(0,1fr)] lg:items-start lg:gap-12">
      {/* Desktop Left Quiet Contents & Category Rail */}
      <aside className="hidden space-y-6 lg:sticky lg:top-[84px] lg:block">
        <nav aria-label="Daftar isi panduan" className="space-y-1">
          <p className="mb-2 text-xs font-semibold text-heading">
            Daftar isi
          </p>
          <a
            href="#panduan-alur"
            className="block py-1 text-[13px] text-ink-secondary transition-colors hover:text-heading active:opacity-75"
          >
            Alur pakai
          </a>
          <a
            href="#panduan-kamus"
            className="block py-1 text-[13px] text-ink-secondary transition-colors hover:text-heading active:opacity-75"
          >
            Kamus istilah
          </a>
          <a
            href="#panduan-tanya"
            className="block py-1 text-[13px] text-ink-secondary transition-colors hover:text-heading active:opacity-75"
          >
            Pertanyaan umum
          </a>
        </nav>

        <div className="border-t border-line pt-5">
          <p className="mb-2.5 text-xs font-semibold text-heading">
            Kelompok istilah
          </p>
          <div className="space-y-1">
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
                  className={`flex w-full items-center justify-between border-l-2 py-1 pl-2.5 text-left text-[13px] transition-colors active:opacity-75 ${
                    active
                      ? "border-accent font-semibold text-heading"
                      : "border-transparent text-ink-secondary hover:text-heading"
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

      {/* Main Editorial Reference Column */}
      <div className="min-w-0 max-w-[960px]">
        <header className="flex flex-col gap-4 border-b border-line pb-6 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-[24px] font-semibold leading-[1.2] tracking-[-0.025em] text-heading sm:text-[28px]">
              Panduan &amp; Kamus
            </h1>
            <p className="mt-1.5 max-w-[56ch] text-[15px] leading-[1.6] text-ink-secondary">
              Arti istilah jurnal yang sering muncul di SmartSari beserta alur
              singkat mencarinya, ditulis dengan bahasa sehari-hari.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            />
            <input
              id="glossary-search"
              aria-label="Cari istilah di kamus"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari istilah, mis. Q1, SINTA, DOI, RIS..."
              className="min-h-[44px] sm:min-h-[42px] w-full rounded-lg border border-line-strong bg-surface py-2 pl-9 pr-9 text-sm text-heading placeholder:text-ink-muted focus:border-accent"
            />
            {searchTerm.trim().length > 0 && (
              <button
                type="button"
                aria-label="Hapus pencarian kamus"
                onClick={() => setSearchTerm("")}
                className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted hover:bg-elevated hover:text-heading"
              >
                <X aria-hidden="true" className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </header>

        {/* Section 1: Flat Numbered Workflow Strip */}
        {!isFiltered && (
          <section id="panduan-alur" className="scroll-mt-24 border-b border-line py-7">
            <h2 className="text-xs font-semibold text-ink-secondary">
              Alur pakai dari awal
            </h2>
            <ol className="mt-4 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map((step) => (
                <li key={step.num} className="min-w-0">
                  <span className="tabular-nums text-xs font-medium text-ink-muted">
                    {step.num}
                  </span>
                  <h3 className="mt-1 text-[15px] font-semibold leading-snug text-heading">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 text-[14px] leading-[1.6] text-ink-body">
                    {step.desc}
                  </p>
                  {step.exampleQuery && step.exampleLabel && (
                    <button
                      type="button"
                      onClick={() => onTryExampleQuery(step.exampleQuery!)}
                      className="mt-2 inline-block text-left text-xs font-medium text-accent-soft hover:underline active:opacity-75"
                    >
                      {step.exampleLabel}
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Section 2: Dictionary-Style Two-Column Glossary */}
        <section id="panduan-kamus" className="scroll-mt-24 pt-7">
          {/* Mobile & Tablet Horizontal Underline Category Filter */}
          <div className="-mx-4 mb-5 flex items-center gap-4 overflow-x-auto no-scrollbar border-b border-line px-4 lg:hidden">
            {GLOSSARY_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`min-h-[40px] shrink-0 whitespace-nowrap border-b-2 text-[13px] transition-colors ${
                    active
                      ? "border-accent font-semibold text-heading"
                      : "border-transparent font-medium text-ink-secondary hover:text-heading"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {isFiltered && (
            <div className="mb-4 flex items-center justify-between gap-2 text-xs text-ink-secondary">
              <span>
                Menampilkan {filteredEntries.length} dari{" "}
                {GLOSSARY_ENTRIES.length} istilah
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setSelectedCategory("all");
                }}
                className="font-medium text-accent-soft hover:underline"
              >
                Tampilkan semua
              </button>
            </div>
          )}

          {filteredEntries.length === 0 ? (
            <div className="border-y border-line py-8 text-center">
              <p className="text-[15px] font-semibold text-heading">
                Istilah &ldquo;{searchTerm}&rdquo; tidak ditemukan
              </p>
              <p className="mt-1 text-sm text-ink-secondary">
                Coba kata lain seperti Q1, SINTA, DOI, PDF, atau RIS.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setSelectedCategory("all");
                }}
                className="mt-3 text-xs font-semibold text-accent-soft hover:underline"
              >
                Tampilkan semua istilah
              </button>
            </div>
          ) : !isFiltered ? (
            <div className="space-y-9">
              {groupedCategories.map((cat) => {
                const items = GLOSSARY_ENTRIES.filter(
                  (entry) => entry.category === cat.id
                );
                return (
                  <div key={cat.id}>
                    <h2 className="mb-3 text-[16px] font-semibold text-heading">
                      {cat.label}
                    </h2>
                    <dl className="divide-y divide-line border-t border-line">
                      {items.map((entry) => (
                        <div
                          key={entry.id}
                          className="py-4 md:grid md:grid-cols-[240px_minmax(0,1fr)] md:gap-8"
                        >
                          <dt className="min-w-0">
                            <span className="block text-[15px] font-semibold leading-snug text-heading">
                              {entry.term}
                            </span>
                            <span className="mt-0.5 block text-[12.5px] text-ink-muted">
                              {entry.subtitle}
                            </span>
                          </dt>
                          <dd className="mt-1.5 max-w-[66ch] text-[14.5px] leading-[1.65] text-ink-body md:mt-0">
                            {entry.description}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                );
              })}
            </div>
          ) : (
            <dl className="divide-y divide-line border-t border-line">
              {filteredEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="py-4 md:grid md:grid-cols-[240px_minmax(0,1fr)] md:gap-8"
                >
                  <dt className="min-w-0">
                    <span className="block text-[15px] font-semibold leading-snug text-heading">
                      {entry.term}
                    </span>
                    <span className="mt-0.5 block text-[12.5px] text-ink-muted">
                      {entry.subtitle}
                    </span>
                  </dt>
                  <dd className="mt-1.5 max-w-[66ch] text-[14.5px] leading-[1.65] text-ink-body md:mt-0">
                    {entry.description}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        {/* Section 3: Compact Native Expandable FAQ */}
        <section id="panduan-tanya" className="mt-10 scroll-mt-24 pt-2">
          <h2 className="mb-3 text-[16px] font-semibold text-heading">
            Pertanyaan umum
          </h2>
          <div className="divide-y divide-line border-y border-line">
            {FAQ_ITEMS.map((item) => (
              <details key={item.q} className="group py-3.5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-medium text-heading hover:text-accent-soft [&::-webkit-details-marker]:hidden">
                  <span>{item.q}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 group-open:rotate-180"
                  />
                </summary>
                <p className="mt-2 max-w-[66ch] text-[14.5px] leading-[1.65] text-ink-body">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </section>
  );
}
