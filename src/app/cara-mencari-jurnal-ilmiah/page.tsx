import type { Metadata } from "next";
import Link from "next/link";
import { ListOrdered } from "lucide-react";
import { LegalPageShell } from "@/components/LegalPageShell";

const SITE_URL = "https://smartsari.my.id";

export const metadata: Metadata = {
  title: "Cara Mencari Jurnal Ilmiah yang Tepat (Panduan Lengkap) | SmartSari",
  description:
    "Panduan lengkap cara mencari jurnal ilmiah untuk skripsi dan penelitian: memilih kata kunci, menyaring sumber tepercaya, membaca cepat, sampai menyusun daftar pustaka. Gratis dengan SmartSari.",
  alternates: { canonical: `${SITE_URL}/cara-mencari-jurnal-ilmiah` },
};

const faqs = [
  {
    q: "Apa kata kunci terbaik untuk mencari jurnal?",
    a: "Gunakan istilah akademik, bukan bahasa sehari-hari. Contoh: alih-alih 'dampak HP ke pelajar', gunakan 'pengaruh penggunaan smartphone terhadap prestasi akademik'. Campurkan istilah Indonesia dan Inggris karena banyak jurnal terbaik berbahasa Inggris.",
  },
  {
    q: "Bagaimana memastikan jurnal yang ditemukan tepercaya?",
    a: "Periksa tiga hal: (1) jurnal menyebut ISSN dan penerbit yang jelas, (2) artikel punya DOI, (3) proses review-nya disebut (peer-reviewed). Artikel open access dari perpustakaan digital yang terindeks SmartSari umumnya memenuhi ketiganya.",
  },
  {
    q: "Berapa banyak jurnal yang dibutuhkan untuk skripsi?",
    a: "Umumnya 20-40 referensi untuk skripsi program sarjana, dengan mayoritas artikel jurnal 5-10 tahun terakhir. Lebih penting relevansinya daripada jumlahnya: 25 artikel yang benar-benar dibaca lebih baik daripada 80 yang hanya dikutip sekilas.",
  },
  {
    q: "Apakah harus membaca seluruh isi artikel?",
    a: "Tidak. Pola efisien: baca abstrak untuk menyaring, lalu pendahuluan dan kesimpulan untuk memahami posisi penelitian, dan metode-hasil hanya untuk artikel yang benar-benar dipakai sebagai rujukan utama.",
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

const steps = [
  {
    title: "Tetapkan pertanyaan penelitian dulu",
    body: "Sebelum mengetik apa pun, rumuskan topik dalam satu kalimat: 'pengaruh X terhadap Y pada Z'. Pertanyaan yang jelas menghasilkan kata kunci yang tajam, dan kata kunci yang tajam menyaring ratusan artikel tidak relevan sejak awal.",
  },
  {
    title: "Susun daftar kata kunci bahasa Indonesia dan Inggris",
    body: "Tuliskan 3-5 variasi istilah, termasuk sinonim akademik. Penelitian yang sama bisa muncul dengan judul berbeda di basis data berbeda, jadi variasi kata kunci memperluas jangkauan pencarian Anda.",
  },
  {
    title: "Cari di satu tempat yang menggabungkan banyak sumber",
    body: "Alih-alih membuka satu per satu basis data, gunakan mesin pencari yang menelusuri banyak perpustakaan digital sekaligus, misalnya SmartSari, yang mencari artikel jurnal terbuka dari berbagai sumber dan menampilkannya dalam satu daftar.",
  },
  {
    title: "Saring hasil dengan filter tahun dan jenis dokumen",
    body: "Batasi pencarian ke artikel jurnal (bukan slide atau berita) dan 5-10 tahun terakhir untuk topik yang cepat berubah. Untuk topik teori klasik, artikel lama yang banyak dikutip justru berharga.",
  },
  {
    title: "Nilai kredibilitas sebelum mengutip",
    body: "Cek DOI, ISSN, nama penerbit, dan apakah artikel melewati telaah sejawat (peer review). Waspadai jurnal predator: penerbit yang menjanjikan terbit kilat tanpa review.",
  },
  {
    title: "Baca dengan pola tiga lapis",
    body: "Abstrak dulu untuk menyaring, pendahuluan dan kesimpulan untuk memahami, metode dan hasil hanya untuk artikel rujukan utama. Fitur ringkasan AI di SmartSari mempercepat lapis pertama dan kedua ini.",
  },
  {
    title: "Catat referensi sejak artikel pertama",
    body: "Simpan setiap artikel relevan ke bookmark saat ditemukan, bukan saat menulis. Di SmartSari, bookmark dapat diekspor langsung menjadi daftar pustaka Word yang rapi, sehingga menghemat berjam-jam pekerjaan di akhir.",
  },
];

export default function CaraMencariJurnalPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <LegalPageShell
        badgeIcon={<ListOrdered className="h-3.5 w-3.5" />}
        badgeLabel="Panduan Penelitian"
        title="Cara Mencari Jurnal Ilmiah yang Tepat"
        subtitle="Panduan langkah demi langkah untuk mahasiswa dan peneliti: dari merumuskan kata kunci sampai daftar pustaka rapi. Berlaku untuk skripsi, tesis, dan penelitian lainnya. Semua langkah bisa dikerjakan gratis dengan SmartSari."
        metaText="SmartSari by AirEvo · Panduan Penelitian"
        currentPath="/cara-mencari-jurnal-ilmiah"
      >
        <div className="space-y-10">
          <section className="space-y-5">
            {steps.map((s, i) => (
              <article
                key={s.title}
                className="rounded-2xl border border-line bg-surface p-5 sm:p-6"
              >
                <h2 className="mb-2 text-[15px] font-semibold text-heading">
                  <span className="mr-2 text-accent-soft">{i + 1}.</span>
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
                  href="/situs-cari-jurnal"
                  className="font-medium text-accent-soft underline underline-offset-4 hover:text-heading"
                >
                  Perbandingan situs cari jurnal ilmiah
                </Link>
              </li>
              <li>
                <Link
                  href="/jurnal-untuk-skripsi"
                  className="font-medium text-accent-soft underline underline-offset-4 hover:text-heading"
                >
                  Cara mencari jurnal untuk skripsi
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
