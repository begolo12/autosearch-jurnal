import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { JournalWorkspace } from "@/components/JournalWorkspace";

type HomeSearchParams = { [key: string]: string | string[] | undefined };

// Meta dinamis per ?q= pada halaman prerendered: pola resmi cacheComponents
// adalah marker connection() di dalam <Suspense> pada body halaman. Konten
// tetap prerender, tetapi generateMetadata boleh membaca searchParams saat
// request. Tanpa ?q=, metadata default dipakai.
async function DynamicMetaGate(): Promise<ReactNode> {
  await connection();
  return null;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<HomeSearchParams>;
}): Promise<Metadata> {
  const params = await searchParams;
  const rawQ = params.q;
  const q = (Array.isArray(rawQ) ? rawQ[0] : rawQ)?.trim() ?? "";

  if (q.length < 2) {
    return {
      alternates: {
        canonical: "https://smartsari.my.id",
      },
    };
  }

  const title = `"${q}" | Pencarian Jurnal | SmartSari`;
  const description = `Hasil pencarian "${q}" di SmartSari: artikel jurnal ilmiah, buku ajar, dan novel terbuka yang bisa dibaca dalam bahasa Indonesia dan diekspor ke Word.`;
  const canonical = `https://smartsari.my.id/?q=${encodeURIComponent(q)}`;

  return {
    title,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      title,
      description,
      url: canonical,
    },
    twitter: {
      title,
      description,
    },
    // Halaman hasil pencarian adalah shell aplikasi dengan konten dinamis:
    // jangan diindeks, tapi crawler boleh menelusuri tautan di dalamnya.
    robots: {
      index: false,
      follow: true,
    },
  };
}

export default function HomePage() {
  return (
    <JournalWorkspace>
      <Suspense fallback={null}>
        <DynamicMetaGate />
      </Suspense>
      <section
        aria-label="Tentang SmartSari"
        className="mx-auto w-full max-w-[1680px] border-t border-line px-4 pb-12 pt-10 text-ink sm:px-6 lg:px-8"
      >
        <div className="mx-auto max-w-3xl space-y-5">
          <h2 className="editorial-serif text-2xl font-medium text-heading">
            SmartSari, mesin pencari jurnal ilmiah, buku ajar &amp; novel
            terbuka
          </h2>
          <p className="text-[15px] leading-relaxed text-ink-secondary">
            SmartSari membantu mahasiswa, dosen, guru, dan peneliti menemukan
            jurnal ilmiah terbuka untuk skripsi, tesis, dan penelitian. Cukup
            ketik topik atau nama penulis, dan SmartSari menelusuri berbagai
            perpustakaan digital sekaligus, termasuk artikel open access
            ber-PDF yang bisa dibaca dan diunduh secara legal. Artikel
            berbahasa asing dapat dibaca dalam bahasa Indonesia, poin
            pentingnya diringkas dengan bantuan AI, dan daftar pustaka dapat
            diekspor ke Word dalam format yang sudah rapi.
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
            , serta{" "}
            <Link
              href="/ketentuan"
              className="font-medium text-accent-soft underline underline-offset-4 hover:text-heading"
            >
              ketentuan layanan
            </Link>
            .
          </p>
        </div>
      </section>
    </JournalWorkspace>
  );
}
