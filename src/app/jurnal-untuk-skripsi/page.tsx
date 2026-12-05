import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { LegalPageShell } from "@/components/LegalPageShell";

const SITE_URL = "https://smartsari.my.id";

export const metadata: Metadata = {
  title: "Cara Mencari Jurnal untuk Skripsi (Panduan Mahasiswa) | SmartSari",
  description:
    "Panduan mencari jurnal ilmiah untuk skripsi: berapa jumlah referensi yang dibutuhkan, cara menyaring artikel tepercaya, mengelola referensi, sampai daftar pustaka otomatis. Gratis dengan SmartSari.",
  alternates: { canonical: `${SITE_URL}/jurnal-untuk-skripsi` },
};

const faqs = [
  {
    q: "Bolehkah skripsi mengutip jurnal berbahasa Inggris?",
    a: "Boleh dan justru dianjurkan — sebagian besar dosen pembimbing mengharapkan referensi internasional. Kalau bahasa Inggris menjadi kendala, SmartSari dapat menerjemahkan artikel langsung ke bahasa Indonesia sehingga Anda tetap bisa memahami dan mengutipnya dengan benar.",
  },
  {
    q: "Apakah artikel dari SmartSari bisa dipakai sebagai sitasi resmi?",
    a: "Bisa. SmartSari menampilkan metadata lengkap artikel (penulis, tahun, judul, jurnal, DOI) dari sumber resminya, sehingga sitasi yang dihasilkan mengikuti format yang benar. Yang dikutip adalah artikel aslinya, SmartSari hanya alat menemukannya.",
  },
  {
    q: "Bagaimana jika jurnal yang dibutuhkan tidak ditemukan?",
    a: "Coba variasikan kata kunci ke istilah yang lebih umum atau lebih spesifik, ganti bahasa pencarian, atau periksa artikel yang mengutip artikel serupa. Jika tetap tidak ada, topik Anda mungkin terlalu sempit — konsultasikan pembatasan topik dengan dosen pembimbing.",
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

const sections = [
  {
    title: "Mulai dari bab tinjauan pustaka, bukan judul",
    body: "Banyak mahasiswa macet karena mencari artikel persis sama dengan judul skripsinya. Cara yang benar: pecah topik menjadi 3-4 konsep kunci, lalu cari artikel per konsep. Skripsi tentang 'pengaruh media sosial terhadap minat belajar siswa SMA' perlu artikel tentang media sosial, artikel tentang minat belajar, dan artikel yang menjembatani keduanya.",
  },
  {
    title: "Target yang realistis: 20-40 referensi inti",
    body: "Mayoritas berupa artikel jurnal 5-10 tahun terakhir, ditambah beberapa sumber teori klasik. Tak perlu mengejar ratusan referensi — pembimbing menilai bagaimana Anda menggunakan referensi, bukan seberapa panjang daftar pustakanya.",
  },
  {
    title: "Kenali tiga jenis artikel yang dibutuhkan skripsi",
    body: "(1) Artikel landasan teori untuk bab 2, (2) artikel metode yang menjelaskan instrumen dan analisis yang Anda pakai, (3) artikel temuan serupa untuk membandingkan hasil di bab pembahasan. Mengetahui keperluan tiap artikel membuat pencarian jauh lebih terarah.",
  },
  {
    title: "Saring dengan tiga pertanyaan cepat",
    body: "Apakah artikel menjawab pertanyaan penelitian saya? Apakah penerbit dan proses review-nya jelas (cek DOI dan ISSN)? Apakah data atau konteksnya masih relevan? Tiga cek ini menyaring hampir semua artikel yang layak dibuang.",
  },
  {
    title: "Kelola referensi sejak hari pertama",
    body: "Setiap artikel relevan langsung disimpan, bukan dicatat bebas di Word terpisah. Di SmartSari, cukup tekan bookmark lalu ekspor ke Word saat bab selesai — penulisan daftar pustaka sudah terformat rapi, tinggal disesuaikan dengan gaya selingkung kampus Anda (APA, Harvard, dan lainnya).",
  },
  {
    title: "Manfaatkan terjemahan untuk literatur internasional",
    body: "Skripsi dengan referensi internasional biasanya dinilai lebih tinggi. Kalau bahasa Inggris jadi hambatan, buka artikelnya di SmartSari dan baca versi terjemahan Indonesia — lalu kutip dari artikel aslinya, bukan dari terjemahannya.",
  },
];

export default function JurnalUntukSkripsiPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <LegalPageShell
        badgeIcon={<GraduationCap className="h-3.5 w-3.5" />}
        badgeLabel="Panduan Mahasiswa"
        title="Cara Mencari Jurnal untuk Skripsi"
        subtitle="Dari bab tinjauan pustaka sampai daftar pustaka: panduan praktis menyusun referensi skripsi tanpa mengerjainya di minggu terakhir. Semua alat yang disebut di sini gratis dipakai."
        metaText="SmartSari by AirEvo · Panduan Mahasiswa"
        currentPath="/jurnal-untuk-skripsi"
      >
        <div className="space-y-10">
          <section className="space-y-5">
            {sections.map((s) => (
              <article
                key={s.title}
                className="rounded-2xl border border-line bg-surface p-5 sm:p-6"
              >
                <h2 className="mb-2 text-[15px] font-semibold text-heading">
                  {s.title}
                </h2>
                <p className="text-sm leading-relaxed text-ink-secondary">
                  {s.body}
                </p>
              </article>
            ))}
          </section>

          <section className="space-y-4">
            <h2 className="editorial-serif text-2xl font-medium text-heading">
              Pertanyaan yang sering diajukan
            </h2>
            <div className="space-y-3">
              {faqs.map((f) => (
                <details
                  key={f.q}
                  className="rounded-2xl border border-line bg-surface p-5"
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

          <section className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
            <h2 className="editorial-serif text-xl font-medium text-heading">
              Terkait
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link
                  href="/cara-mencari-jurnal-ilmiah"
                  className="font-medium text-accent-soft underline underline-offset-4 hover:text-heading"
                >
                  Cara mencari jurnal ilmiah yang tepat
                </Link>
              </li>
              <li>
                <Link
                  href="/situs-cari-jurnal"
                  className="font-medium text-accent-soft underline underline-offset-4 hover:text-heading"
                >
                  Perbandingan situs cari jurnal ilmiah
                </Link>
              </li>
              <li>
                <Link
                  href="/cari-jurnal"
                  className="font-medium text-accent-soft underline underline-offset-4 hover:text-heading"
                >
                  Panduan cari jurnal dengan SmartSari
                </Link>
              </li>
            </ul>
          </section>
        </div>
      </LegalPageShell>
    </>
  );
}
