// Validasi cepat tautan PDF penerbit: banyak repositori (mis. Deepublish)
// menolak akses langsung dengan 403 sehingga pembaca gagal memuat padahal
// metadata OpenAlex mengklaim PDF tersedia. Hasil dengan PDF mati
// disembunyikan dari daftar agar yang tampil semuanya bisa dibaca penuh.

const VERDICT_TTL_MS = 24 * 60 * 60 * 1000;
const verdictCache = new Map<string, { ok: boolean; at: number }>();

async function checkPdfUrl(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      // Beberapa repositori menolak request tanpa User-Agent peramban.
      headers: { "User-Agent": "Mozilla/5.0 (compatible; SmartSariBot)" },
      signal: AbortSignal.timeout(2000),
    });
    // 405 = server tidak mengizinkan HEAD; anggap tautan berlaku.
    return res.status < 400 || res.status === 405;
  } catch {
    return false;
  }
}

/**
 * Mengembalikan hanya paper dengan tautan PDF yang masih hidup.
 * `max` membatasi jumlah pengecekan agar latensi pencarian terkendali —
 * item di luar cakupan diteruskan tanpa divalidasi.
 */
export async function dropDeadPdfLinks<
  T extends { paperKey: string; pdfUrl?: string | null },
>(papers: T[], max = 16): Promise<T[]> {
  const now = Date.now();
  const targets = papers.slice(0, max).filter((p) => Boolean(p.pdfUrl));
  const verdicts = await Promise.all(
    targets.map(async (p) => {
      const key = p.pdfUrl!;
      const hit = verdictCache.get(key);
      if (hit && now - hit.at < VERDICT_TTL_MS) return hit.ok;
      const ok = await checkPdfUrl(key);
      verdictCache.set(key, { ok, at: now });
      return ok;
    })
  );

  const verdictByPaper = new Map<string, boolean>();
  targets.forEach((p, i) => verdictByPaper.set(p.paperKey, verdicts[i]));

  return papers.filter(
    (p) => !p.pdfUrl || !verdictByPaper.has(p.paperKey) || verdictByPaper.get(p.paperKey)!
  );
}
