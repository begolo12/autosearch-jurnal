import type { Metadata } from "next";
import Link from "next/link";
import { JournalWorkspace } from "@/components/JournalWorkspace";

export const metadata: Metadata = {
  alternates: {
    canonical: "https://smartsari.my.id",
  },
};

export default function HomePage() {
  return (
    <>
      <JournalWorkspace />
      <section
        aria-label="Tentang SmartSari"
        className="border-t border-line bg-canvas px-4 py-12 text-ink sm:px-8 md:ml-56"
      >
        <div className="mx-auto max-w-3xl space-y-6">
          <h2 className="editorial-serif text-2xl font-medium text-heading">
            SmartSari — mesin pencari jurnal ilmiah, buku ajar &amp; novel
            terbuka
          </h2>
          <p className="text-[15px] leading-relaxed text-ink-secondary">
            SmartSari membantu mahasiswa, dosen, guru, dan peneliti mencari
            jurnal ilmiah terbuka untuk skripsi, tesis, dan penelitian. Cukup
            ketik topik atau nama penulis, dan SmartSari menelusuri berbagai
            perpustakaan digital sekaligus — termasuk artikel open access
            ber-PDF yang bisa dibaca dan diunduh secara legal. Artikel
            berbahasa asing dapat dibaca langsung dalam bahasa Indonesia,
            poin-poin pentingnya diringkas dengan bantuan AI, dan daftar
            pustaka dapat diekspor ke Word dalam format yang sudah rapi.
          </p>
          <p className="text-sm text-ink-secondary">
            Pelajari lebih lanjut di halaman panduan kami:{" "}
            <Link
              href="/cara-mencari-jurnal-ilmiah"
              className="font-medium text-accent-soft underline underline-offset-4 hover:text-heading"
            >
              cara mencari jurnal ilmiah
            </Link>
            ,{" "}
            <Link
              href="/situs-cari-jurnal"
              className="font-medium text-accent-soft underline underline-offset-4 hover:text-heading"
            >
              perbandingan situs cari jurnal
            </Link>
            ,{" "}
            <Link
              href="/jurnal-untuk-skripsi"
              className="font-medium text-accent-soft underline underline-offset-4 hover:text-heading"
            >
              mencari jurnal untuk skripsi
            </Link>
            , dan{" "}
            <Link
              href="/ketentuan"
              className="font-medium text-accent-soft underline underline-offset-4 hover:text-heading"
            >
              ketentuan layanan
            </Link>{" "}
            kami.
          </p>
        </div>
      </section>
    </>
  );
}
