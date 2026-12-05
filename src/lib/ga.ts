// Pelacakan event GA4. gtag() didefinisikan di layout.tsx (script inline),
// jadi cukup panggil window.gtag bila tersedia. Semua panggilan dijaga agar
// tidak pernah mengganggu alur utama bila analytics diblokir ekstensi.

export type GaEventName =
  | "search"
  | "no_result"
  | "open_pdf"
  | "share_wa"
  | "export_docx";

type GtagFn = (...args: unknown[]) => void;

function getGtag(): GtagFn | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { gtag?: GtagFn };
  return typeof w.gtag === "function" ? w.gtag : null;
}

export function trackEvent(
  event: GaEventName,
  params: Record<string, string | number | boolean> = {}
): void {
  try {
    getGtag()?.("event", event, params);
  } catch {
    // Analytics tidak boleh memutus interaksi pengguna.
  }
}
