// Monitoring error sisi server. Aktif hanya bila SENTRY_DSN diisi di env
// (Vercel). Tanpa DSN, register() no-op sehingga tidak ada biaya runtime.
export async function register() {
  if (!process.env.SENTRY_DSN && !process.env.NEXT_PUBLIC_SENTRY_DSN) {
    return;
  }
  const Sentry = await import("@sentry/nextjs");
  Sentry.init({
    dsn: process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: process.env.VERCEL_ENV ?? "development",
    tracesSampleRate: process.env.VERCEL_ENV ? 0.1 : 1.0,
  });
}

// Hook wajib Next.js 15+/16: tanpa ini, error pada route handler dan RSC
// hanya menghasilkan span, bukan issue di dashboard Sentry.
type CaptureRequestError = (typeof import("@sentry/nextjs"))["captureRequestError"];

export async function onRequestError(...args: Parameters<CaptureRequestError>) {
  if (!process.env.SENTRY_DSN && !process.env.NEXT_PUBLIC_SENTRY_DSN) {
    return;
  }
  const { captureRequestError } = await import("@sentry/nextjs");
  captureRequestError(...args);
}
