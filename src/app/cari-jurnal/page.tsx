import type { Metadata } from "next";
import { BookOpenCheck } from "lucide-react";
import { LegalPageShell } from "@/components/LegalPageShell";

const SITE_URL = "https://smartsari.my.id";

export const metadata: Metadata = {
  title: "Cari Jurnal Ilmiah Gratis dalam Bahasa Indonesia | SmartSari",
  description:
    "Cara cari jurnal ilmiah gratis untuk skripsi, tesis, dan penelitian: mesin pencari jurnal terbuka SmartSari, baca langsung dalam bahasa Indonesia, ringkas poin penting, dan rapikan daftar pustaka.",
  alternates: {
    canonical: `${SITE_URL}/cari-jurnal`,
  },
};

const faqs = [
  {
    q: "Bagaimana cara mencari jurnal ilmiah di SmartSari?",
    a: "Ketik topik, judul, atau nama penulis pada kolom pencarian di halaman utama SmartSari, lalu tekan tombol cari. SmartSari mencari artikel jurnal terbuka (open access) dari berbagai perpustakaan digital dan menampilkan hasilnya dalam daftar yang bisa Anda baca langsung.",
  },
  {
    q: "Apakah SmartSari gratis?",
    a: "Ya. Pencarian dan pembacaan jurnal, buku ajar, serta novel terbuka di SmartSari gratis. Fitur tambahan seperti penerjemahan dan ekspor ke Word mengikuti kuota harian yang tercantum di dalam aplikasi.",
  },
  {
    q: "Apakah jurnal yang ditemukan SmartSari legal untuk diunduh?",
    a: "SmartSari hanya mengindeks dan menampilkan artikel dari sumber terbuka (open access), sehingga artikel dapat dibaca dan diunduh secara legal sesuai lisensi yang berlaku di sumber aslinya.",
  },
  {
    q: "Apakah hasil jurnal bisa diterjemahkan ke bahasa Indonesia?",
    a: "Bisa. Setelah artikel dibuka, gunakan fitur terjemahan SmartSari untuk membaca artikel berbahasa asing langsung dalam bahasa Indonesia, lalu tanyakan isi artikelnya dengan fitur diskusi AI.",
  },
  {
    q: "Apakah SmartSari bisa merapikan daftar pustaka?",
    a: "Bisa. Simpan artikel yang Anda temukan ke bookmark, lalu ekspor daftar pustaka ke format Word (.docx) yang sudah dirapikan — cocok untuk skripsi, tesis, dan laporan penelitian.",
  },
];

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

const points = [
  {
    title: "Satu kolom pencarian untuk semua sumber",
    body: "SmartSari menelusuri jurnal ilmiah terbuka dari berbagai perpustakaan digital sekaligus, sehingga Anda tidak perlu berpindah-pindah situs untuk menemukan referensi.",
  },
  {
    title: "Baca dalam bahasa Indonesia",
    body: "Artikel berbahasa asing dapat diterjemahkan langsung di dalam aplikasi, sehingga literatur internasional lebih mudah dipahami.",
  },
  {
    title: "Pahami poin penting dengan AI",
    body: "Fitur ringkasan dan diskusi AI membantu menangkap inti artikel, memetakan pembahasan, dan menyiapkan catatan tinjauan pustaka.",
  },
  {
    title: "Daftar pustaka rapi, siap ekspor",
    body: "Kumpulkan referensi di bookmark lalu ekspor ke Word (.docx) dengan penulisan daftar pustaka yang sudah dirapikan.",
  },
];

export default function CariJurnalPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <LegalPageShell
        badgeIcon={<BookOpenCheck className="h-3.5 w-3.5" />}
        badgeLabel="Panduan Pencarian Jurnal"
        title="Cari Jurnal Ilmiah Gratis dengan SmartSari"
        subtitle="SmartSari adalah mesin pencari jurnal ilmiah, buku ajar, dan novel terbuka. Temukan referensi untuk skripsi, tesis, atau penelitian, baca langsung dalam bahasa Indonesia, dan rapikan daftar pustakanya — semuanya dari satu tempat."
        metaText="SmartSari by AirEvo · Panduan Pencarian Jurnal"
        currentPath="/cari-jurnal"
      >
        <div className="space-y-10">
          <section className="space-y-4 text-[15px] leading-relaxed text-ink">
            <h2 className="editorial-serif text-2xl font-medium text-heading">
              Cara mencari jurnal ilmiah di SmartSari
            </h2>
            <ol className="list-decimal space-y-3 pl-5">
              <li>
                Buka halaman utama SmartSari dan ketik topik penelitian, judul
                artikel, atau nama penulis pada kolom pencarian.
              </li>
              <li>
                Saring hasil berdasarkan jenis konten: artikel jurnal ilmiah,
                buku ajar, atau novel terbuka.
              </li>
              <li>
                Baca artikel langsung di SmartSari — termasuk PDF — atau
                terjemahkan ke bahasa Indonesia bila artikel berbahasa asing.
              </li>
              <li>
                Simpan referensi penting ke bookmark, gunakan AI untuk meringkas
                isi, lalu ekspor daftar pustaka ke Word.
              </li>
            </ol>
          </section>

          <section className="space-y-4">
            <h2 className="editorial-serif text-2xl font-medium text-heading">
              Kenapa memakai SmartSari
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {points.map((p) => (
                <div
                  key={p.title}
                  className="rounded-2xl border border-line bg-surface p-5"
                >
                  <h3 className="mb-1.5 text-[15px] font-semibold text-heading">
                    {p.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-ink-secondary">
                    {p.body}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="editorial-serif text-2xl font-medium text-heading">
              Pertanyaan yang sering diajukan
            </h2>
            <div className="space-y-3">
              {faqs.map((f) => (
                <details
                  key={f.q}
                  className="group rounded-2xl border border-line bg-surface p-5"
                >
                  <summary className="cursor-pointer list-none text-[15px] font-semibold text-heading marker:hidden">
                    {f.q}
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
                    {f.a}
                  </p>
                </details>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-6 text-center sm:p-8">
            <h2 className="editorial-serif text-xl font-medium text-heading">
              Mulai cari jurnal sekarang
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-ink-secondary">
              Gratis, tanpa langganan untuk pencarian. Cocok untuk mahasiswa,
              dosen, guru, dan peneliti yang butuh referensi tepercaya.
            </p>
          </section>
        </div>
      </LegalPageShell>
    </>
  );
}
