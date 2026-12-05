// Monitoring error sisi klien. Dynamic import: tanpa NEXT_PUBLIC_SENTRY_DSN
// bundle SDK tidak pernah dimuat, jadi ukuran halaman tidak berubah.
// Hook opsional onRouterTransitionStart tidak dipasang karena SDK dimuat
// asinkron; pelacakan error tetap berjalan penuh.
if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  void import("@sentry/nextjs").then((Sentry) => {
    Sentry.init({
      dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
      environment: process.env.VERCEL_ENV ?? "development",
      tracesSampleRate: process.env.VERCEL_ENV ? 0.1 : 1.0,
    });
  });
}
