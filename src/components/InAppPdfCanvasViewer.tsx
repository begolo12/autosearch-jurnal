"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Minus, Plus } from "lucide-react";

interface InAppPdfCanvasViewerProps {
  pdfData: ArrayBuffer;
  title: string;
  cacheLabel?: string | null;
  onLoadError?: () => void;
}

type PdfDocumentProxy = import("pdfjs-dist").PDFDocumentProxy;

interface PdfPageCanvasProps {
  pdfDoc: PdfDocumentProxy;
  pageNumber: number;
  containerWidth: number;
  zoom: number;
  onBecomeVisible: (pageNumber: number) => void;
}

function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  containerWidth,
  zoom,
  onBecomeVisible,
}: PdfPageCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [shouldRender, setShouldRender] = useState(pageNumber <= 2);
  const [aspectRatio, setAspectRatio] = useState(1.414); // A4 default
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const loadObserver = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShouldRender(true);
        }
      },
      { rootMargin: "600px 0px" }
    );
    loadObserver.observe(el);

    const activeObserver = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onBecomeVisible(pageNumber);
        }
      },
      { threshold: 0.35 }
    );
    activeObserver.observe(el);

    return () => {
      loadObserver.disconnect();
      activeObserver.disconnect();
    };
  }, [pageNumber, onBecomeVisible]);

  useEffect(() => {
    if (!shouldRender || containerWidth <= 0) return;
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;

    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const ratio =
          baseViewport.width > 0
            ? baseViewport.height / baseViewport.width
            : 1.414;
        setAspectRatio(ratio);

        const targetCssWidth = Math.max(
          220,
          Math.floor((containerWidth - 24) * zoom)
        );
        const cssScale = targetCssWidth / baseViewport.width;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: cssScale * dpr });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        renderTask = page.render({
          canvas,
          canvasContext: ctx,
          viewport,
        });
        await renderTask.promise;
        if (!cancelled) setRendered(true);
      } catch (err) {
        const name =
          err && typeof err === "object" && "name" in err
            ? String((err as { name?: string }).name)
            : "";
        if (name !== "RenderingCancelledException") {
          console.warn(`[SmartSari] PDF page ${pageNumber} render error:`, err);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // Ignore cancel error
        }
      }
    };
  }, [pdfDoc, pageNumber, containerWidth, zoom, shouldRender]);

  const displayWidth = Math.max(
    220,
    Math.floor(Math.max(containerWidth - 24, 240) * zoom)
  );
  const placeholderHeight = Math.round(displayWidth * aspectRatio);

  return (
    <div
      ref={wrapperRef}
      className="relative mx-auto flex justify-center"
      style={{
        minHeight: rendered ? undefined : `${placeholderHeight}px`,
      }}
    >
      <canvas
        ref={canvasRef}
        aria-label={`Halaman ${pageNumber}`}
        className={`block rounded-md bg-white shadow-sm ring-1 ring-black/10 transition-opacity duration-200 ${
          rendered ? "opacity-100" : "opacity-0"
        }`}
      />
      {!rendered && (
        <div
          className="absolute inset-0 mx-auto flex items-center justify-center rounded-md border border-line bg-surface/80"
          style={{ width: `${displayWidth}px`, height: `${placeholderHeight}px` }}
        >
          <span className="text-xs text-ink-secondary">
            Menyiapkan halaman {pageNumber}...
          </span>
        </div>
      )}
    </div>
  );
}

export function InAppPdfCanvasViewer({
  pdfData,
  title,
  cacheLabel,
  onLoadError,
}: InAppPdfCanvasViewerProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [pdfDoc, setPdfDoc] = useState<PdfDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [containerWidth, setContainerWidth] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const w = Math.min(el.clientWidth, window.innerWidth);
      if (w > 0) setContainerWidth(w);
    };
    updateWidth();
    const rafId = window.requestAnimationFrame(updateWidth);

    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [pdfDoc, loading]);

  useEffect(() => {
    let active = true;
    let loadedDoc: PdfDocumentProxy | null = null;
    let loadingTask: { destroy: () => Promise<void>; promise: Promise<PdfDocumentProxy> } | null =
      null;

    queueMicrotask(() => {
      if (active) {
        setLoading(true);
        setError(null);
      }
    });

    (async () => {
      try {
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        const dataCopy = new Uint8Array(pdfData.slice(0));
        loadingTask = pdfjsLib.getDocument({
          data: dataCopy,
          useSystemFonts: true,
        });
        const doc = await loadingTask.promise;
        if (!active) {
          await loadingTask.destroy();
          return;
        }
        loadedDoc = doc;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);
      } catch (err) {
        console.warn("[SmartSari] PDF.js load error:", err);
        if (active) {
          setError("Dokumen PDF tidak dapat dirender di penampil internal.");
          onLoadError?.();
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      if (loadedDoc) {
        void loadedDoc.cleanup();
      }
      if (loadingTask) {
        void loadingTask.destroy();
      }
    };
  }, [pdfData, onLoadError]);

  const handlePageVisible = useCallback((pageNum: number) => {
    setCurrentPage(pageNum);
  }, []);

  const handleZoomOut = () =>
    setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))));
  const handleZoomIn = () =>
    setZoom((z) => Math.min(2.0, Number((z + 0.15).toFixed(2))));
  const handleZoomReset = () => setZoom(1);

  if (loading) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center bg-canvas p-6">
        <div className="flex items-center gap-2 text-xs font-medium text-accent-soft">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Menyiapkan halaman PDF di pembaca SmartSari...</span>
        </div>
      </div>
    );
  }

  if (error || !pdfDoc) {
    return (
      <div className="flex flex-1 items-center justify-center bg-canvas p-6 text-center text-xs text-ink-secondary">
        {error || "Dokumen PDF belum siap ditampilkan."}
      </div>
    );
  }

  return (
    <div
      className="flex min-h-0 min-w-0 w-full flex-1 flex-col bg-canvas"
      aria-label={`Penampil PDF ${title}`}
    >
      {/* Compact Sticky Control Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-surface/95 px-3 py-1.5 text-xs text-ink-secondary">
        <div className="flex items-center gap-2">
          <span className="font-medium tabular-nums text-heading">
            Hal {currentPage} / {numPages}
          </span>
          {cacheLabel && (
            <span className="hidden rounded-full border border-line-strong bg-canvas px-2 py-0.5 text-[11px] text-ink-secondary sm:inline-flex">
              {cacheLabel}
            </span>
          )}
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-md border border-line-strong bg-canvas p-0.5"
          role="group"
          aria-label="Pembesaran halaman PDF"
        >
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={zoom <= 0.75}
            aria-label="Perkecil halaman"
            className="inline-flex h-7 w-7 items-center justify-center rounded text-ink-strong hover:bg-elevated disabled:opacity-40"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleZoomReset}
            className="min-w-[44px] rounded px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-ink-strong hover:bg-elevated"
          >
            {zoom === 1 ? "Pas" : `${Math.round(zoom * 100)}%`}
          </button>
          <button
            type="button"
            onClick={handleZoomIn}
            disabled={zoom >= 2.0}
            aria-label="Perbesar halaman"
            className="inline-flex h-7 w-7 items-center justify-center rounded text-ink-strong hover:bg-elevated disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable PDF Canvas Pages */}
      <div
        ref={scrollContainerRef}
        className={`min-w-0 w-full flex-1 overflow-y-auto bg-canvas/80 px-3 py-4 ${
          zoom > 1 ? "overflow-x-auto" : "overflow-x-hidden"
        }`}
      >
        <div className="mx-auto flex flex-col gap-3">
          {Array.from({ length: numPages }, (_, idx) => (
            <PdfPageCanvas
              key={idx + 1}
              pdfDoc={pdfDoc}
              pageNumber={idx + 1}
              containerWidth={containerWidth}
              zoom={zoom}
              onBecomeVisible={handlePageVisible}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
