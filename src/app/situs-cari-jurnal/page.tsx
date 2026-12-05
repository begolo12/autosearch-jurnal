import type { Metadata } from "next";
import Link from "next/link";
import { Globe2 } from "lucide-react";
import { LegalPageShell } from "@/components/LegalPageShell";

const SITE_URL = "https://smartsari.my.id";

export const metadata: Metadata = {
  title: "Situs Cari Jurnal Ilmiah: Mana yang Terbaik? | SmartSari",
  description:
    "Perbandingan situs cari jurnal ilmiah: Garuda, DOAJ, Google Scholar, OpenAlex, dan lainnya: kelebihan, keterbatasan, dan cara memakainya bersama-sama. Termasuk cara mencari semuanya sekaligus lewat SmartSari.",
  alternates: { canonical: `${SITE_URL}/situs-cari-jurnal` },
};

const faqs = [
  {
    q: "Situs apa yang paling baik untuk mencari jurnal Indonesia?",
    a: "Untuk jurnal Indonesia, Garuda (garuda.kemdikbud.go.id) paling lengkap karena menjadi repositori nasional. Namun antarmukanya berupa basis data manual, jadi Anda harus membuka banyak artikel satu per satu. SmartSari mempermudah dengan menelusuri banyak sumber sekaligus dan meringkas isi artikel dengan AI.",
  },
  {
    q: "Apakah Google Scholar cukup?",
    a: "Google Scholar sangat luas tetapi tidak membedakan mana artikel yang legal untuk dibaca penuh dan mana yang berbayar. Banyak hasilnya hanya menuju paywall. SmartSari hanya menampilkan artikel terbuka yang benar-benar bisa Anda baca dan unduh secara legal.",
  },
  {
    q: "Apa itu jurnal predator dan bagaimana menghindarinya?",
    a: "Jurnal predator adalah penerbit nakal yang menerbitkan artikel tanpa telaah sejawat (peer review) demi biaya. Cirinya: menjanjikan terbit dalam hitungan hari, daftar editornya tidak jelas, dan mengirim email ajakan massal. Selalu periksa DOI, ISSN, dan reputasi penerbit sebelum mengutip.",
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

const sources = [
  {
    name: "SmartSari",
    url: "/",
    kind: "Mesin pencari gabungan",
    pros: "Menelusuri banyak basis data sekaligus, hanya menampilkan artikel yang legal dibaca penuh, meringkas dengan AI, menerjemahkan ke bahasa Indonesia, dan mengekspor daftar pustaka ke Word.",
    cons: "Fokus pada artikel terbuka (open access); artikel berbayar yang tidak tersedia terbuka tidak ditampilkan.",
  },
  {
    name: "Garuda",
    url: "https://garuda.kemdikbud.go.id",
    kind: "Repositori nasional Indonesia",
    pros: "Sumber jurnal Indonesia paling lengkap, dikelola Kemendikbudristek.",
    cons: "Pencarian per-basis data; kualitas jurnal bervariasi sehingga perlu dicek satu per satu.",
  },
  {
    name: "DOAJ",
    url: "https://doaj.org",
    kind: "Direktori open access dunia",
    pros: "Kurasi ketat: jurnal yang masuk lolos pemeriksaan kualitas.",
    cons: "Cakupan jurnal Indonesia terbatas; antarmuka berbahasa Inggris.",
  },
  {
    name: "Google Scholar",
    url: "https://scholar.google.com",
    kind: "Mesin pencari akademik",
    pros: "Cakupan paling luas di dunia, termasuk preprint dan tesis.",
    cons: "Banyak hasil menuju paywall; sulit memisahkan artikel legal dari yang berbayar.",
  },
  {
    name: "OpenAlex / Crossref / Europe PMC",
    url: "https://openalex.org",
    kind: "Basis data metadata terbuka",
    pros: "Data terstruktur lengkap (DOI, sitasi, afiliasi), dan itu yang banyak dipakai aplikasi riset.",
    cons: "Berupa basis data mentah, kurang nyaman untuk dibaca langsung oleh mahasiswa.",
  },
];

export default function SitusCariJurnalPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <LegalPageShell
        badgeIcon={<Globe2 className="h-3.5 w-3.5" />}
        badgeLabel="Referensi Sumber"
        title="Situs Cari Jurnal Ilmiah: Pilih yang Mana?"
        subtitle="Setiap situs punya kekuatan dan keterbatasannya sendiri. Panduan ini merangkum sumber-sumber utama untuk mencari jurnal ilmiah, dan cara menggabungkannya agar penelitian Anda lebih cepat."
        metaText="SmartSari by AirEvo · Referensi Sumber"
        currentPath="/situs-cari-jurnal"
      >
        <div className="space-y-10">
          <section className="space-y-4">
            {sources.map((s) => (
              <article
                key={s.name}
                className="rounded-2xl border border-line bg-surface p-5 sm:p-6"
              >
                <div className="mb-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2 className="text-[16px] font-semibold text-heading">
                    {s.name}
                  </h2>
                  <span className="text-xs font-medium text-ink-muted">
                    {s.kind}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-ink-secondary">
                  <strong className="font-semibold text-ink-body">Plus:</strong>{" "}
                  {s.pros}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                  <strong className="font-semibold text-ink-body">
                    Minus:
                  </strong>{" "}
                  {s.cons}
                </p>
                {s.url.startsWith("/") ? null : (
                  <p className="mt-2 text-xs text-ink-muted">{s.url}</p>
                )}
              </article>
            ))}
          </section>

          <section className="space-y-4">
            <h2 className="editorial-serif text-2xl font-medium text-heading">
              Cara paling efisien: gabungkan semuanya
            </h2>
            <p className="text-[16px] leading-relaxed text-ink">
              Cara kerja paling hemat waktu: gunakan satu mesin pencari yang
              sudah menelusuri basis data di atas sekaligus.{" "}
              <Link
                href="/"
                className="font-medium text-accent-soft underline underline-offset-4 hover:text-heading"
              >
                SmartSari
              </Link>{" "}
              menelusuri OpenAlex, Crossref, Europe PMC, dan sumber lain dalam
              satu pencarian, hanya menampilkan artikel yang bisa Anda baca
              penuh secara legal, lalu membantu meringkas, menerjemahkan, dan
              merapikan daftar pustakanya.
            </p>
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
                  <summary className="cursor-pointer list-none text-[16px] font-semibold text-heading marker:hidden">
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
