"use client";

import { useMemo, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { formatExtractedPdfText } from "@/lib/pdf-text-formatter";
import type { JournalPaper } from "@/lib/types";

interface FormattedPdfTextViewProps {
  rawText: string;
  paper: JournalPaper;
  fontSize: "sm" | "md" | "lg";
}

export function FormattedPdfTextView({
  rawText,
  paper,
  fontSize,
}: FormattedPdfTextViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  const doc = useMemo(
    () =>
      formatExtractedPdfText(rawText, {
        title: paper.title,
        venue: paper.venue ?? undefined,
      }),
    [rawText, paper.title, paper.venue]
  );

  const bodySizeClass =
    fontSize === "sm"
      ? "text-[14.5px] leading-[1.78]"
      : fontSize === "lg"
        ? "text-[17.5px] leading-[1.86]"
        : "text-[15.5px] leading-[1.82]";

  const handleCopyText = async () => {
    if (!doc.plainText) return;
    try {
      await navigator.clipboard.writeText(doc.plainText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleJumpToSection = (id: string) => {
    const root = containerRef.current;
    if (!root) return;
    const target = root.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div ref={containerRef} className="flex-1 overflow-y-auto bg-canvas">
      <article className="mx-auto w-full max-w-[66ch] px-4 py-6 sm:px-7 sm:py-7">
        {/* Editorial Masthead */}
        <header className="mb-5 border-b border-line pb-4">
          <h3 className="editorial-serif text-[22px] font-medium leading-[1.25] tracking-[-0.02em] text-heading sm:text-[26px]">
            {paper.title}
          </h3>
          {(paper.authors.length > 0 || paper.venue || paper.year) && (
            <p className="mt-2 text-[13px] leading-relaxed text-ink-secondary">
              {[
                paper.authors.length > 0
                  ? paper.authors.slice(0, 4).join(", ") +
                    (paper.authors.length > 4 ? " dkk." : "")
                  : null,
                paper.venue,
                paper.year ? String(paper.year) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs tabular-nums text-ink-secondary">
              ~{doc.readingMinutes} mnt baca ·{" "}
              {doc.wordCount.toLocaleString("id-ID")} kata
            </span>
            <button
              type="button"
              onClick={() => void handleCopyText()}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-2.5 py-1 text-xs font-medium text-ink-strong hover:border-accent hover:text-heading"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-ok" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin Teks</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Quick Section Navigation */}
        {doc.sections.length >= 2 && (
          <nav
            aria-label="Daftar bagian artikel"
            className="mb-6 flex flex-wrap items-center gap-1.5"
          >
            <span className="mr-1 text-xs font-medium text-ink-secondary">
              Bagian:
            </span>
            {doc.sections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => handleJumpToSection(sec.id)}
                className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary transition-colors hover:border-accent hover:text-heading"
              >
                {sec.label}
              </button>
            ))}
          </nav>
        )}

        {/* Formatted Document Blocks */}
        <div className={`space-y-4 ${bodySizeClass}`}>
          {doc.blocks.map((block, idx) => {
            if (block.type === "abstract") {
              return (
                <section
                  key={`${block.id}-${idx}`}
                  id={block.id}
                  className="scroll-mt-4 space-y-2.5 rounded-xl border border-line bg-surface px-4 py-4 sm:px-5"
                >
                  <h4 className="text-xs font-semibold text-accent-soft">
                    {block.label}
                  </h4>
                  <div className="space-y-3 text-ink-strong">
                    {block.paragraphs.map((p, pIdx) => (
                      <p key={pIdx} className="text-pretty">
                        {p}
                      </p>
                    ))}
                  </div>
                </section>
              );
            }

            if (block.type === "keywords") {
              return (
                <div
                  key={`kw-${idx}`}
                  className="flex flex-wrap items-center gap-1.5 pt-1"
                >
                  <span className="text-xs font-semibold text-ink-secondary">
                    {block.label}:
                  </span>
                  {block.items.map((item, kIdx) => (
                    <span
                      key={kIdx}
                      className="rounded-md border border-line bg-elevated px-2.5 py-0.5 text-xs text-ink-body"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              );
            }

            if (block.type === "heading") {
              if (block.level === 2) {
                return (
                  <h4
                    key={`${block.id}-${idx}`}
                    id={block.id}
                    className="editorial-serif scroll-mt-4 border-b border-line pb-1.5 pt-5 text-[19px] font-medium leading-snug text-heading sm:text-[20px]"
                  >
                    {block.text}
                  </h4>
                );
              }
              return (
                <h5
                  key={`${block.id}-${idx}`}
                  id={block.id}
                  className="scroll-mt-4 pt-3 text-[15px] font-semibold leading-snug text-heading sm:text-[16px]"
                >
                  {block.text}
                </h5>
              );
            }

            if (block.type === "list") {
              if (block.ordered) {
                return (
                  <ol
                    key={`ol-${idx}`}
                    className="list-decimal space-y-2 pl-5 text-ink-strong"
                  >
                    {block.items.map((item, iIdx) => (
                      <li key={iIdx} className="text-pretty">
                        {item}
                      </li>
                    ))}
                  </ol>
                );
              }
              return (
                <ul
                  key={`ul-${idx}`}
                  className="list-disc space-y-2 pl-5 text-ink-strong"
                >
                  {block.items.map((item, iIdx) => (
                    <li key={iIdx} className="text-pretty">
                      {item}
                    </li>
                  ))}
                </ul>
              );
            }

            if (block.type === "caption") {
              return (
                <figure
                  key={`cap-${idx}`}
                  className="rounded-lg border border-line bg-surface/75 px-3.5 py-2.5 text-[13px] leading-relaxed text-ink-secondary"
                >
                  <span className="font-semibold text-heading">
                    {block.label}
                  </span>{" "}
                  {block.text}
                </figure>
              );
            }

            if (block.type === "reference_list") {
              return (
                <ol
                  key={`ref-${idx}`}
                  className="list-none space-y-2 border-t border-line pt-3 text-[13px] leading-[1.65] text-ink-secondary"
                >
                  {block.items.map((ref, rIdx) => (
                    <li key={rIdx} className="text-pretty">
                      {ref}
                    </li>
                  ))}
                </ol>
              );
            }

            if (block.type === "note") {
              return (
                <p
                  key={`note-${idx}`}
                  className="rounded-lg border border-line bg-elevated/60 px-3.5 py-2.5 text-xs text-ink-secondary"
                >
                  {block.text}
                </p>
              );
            }

            return (
              <p key={`p-${idx}`} className="text-pretty text-ink-strong">
                {block.text}
              </p>
            );
          })}
        </div>
      </article>
    </div>
  );
}
