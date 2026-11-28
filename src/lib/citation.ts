import type { JournalPaper } from "@/lib/types";

export type CitationFormat =
  | "apa"
  | "ieee"
  | "chicago"
  | "vancouver"
  | "bibtex";

function formatApaAuthor(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 1) return name.trim();
  const last = parts[parts.length - 1];
  const initials = parts
    .slice(0, -1)
    .map((p) => `${p.charAt(0).toUpperCase()}.`)
    .join(" ");
  return `${last}, ${initials}`;
}

function formatIeeeAuthor(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 1) return name.trim();
  const last = parts[parts.length - 1];
  const initials = parts
    .slice(0, -1)
    .map((p) => `${p.charAt(0).toUpperCase()}.`)
    .join(" ");
  return `${initials} ${last}`;
}

export function formatApa(paper: JournalPaper): string {
  const authors =
    paper.authors.length === 0
      ? "Anonim"
      : paper.authors.length === 1
        ? formatApaAuthor(paper.authors[0])
        : paper.authors.length <= 5
          ? `${paper.authors
              .slice(0, -1)
              .map(formatApaAuthor)
              .join(", ")}, & ${formatApaAuthor(
              paper.authors[paper.authors.length - 1]
            )}`
          : `${formatApaAuthor(paper.authors[0])}, dkk.`;

  const year = paper.year ? `(${paper.year})` : "(t.t.)";
  const venue = paper.venue ? ` ${paper.venue}.` : "";
  const doi = paper.doi ? ` https://doi.org/${paper.doi}` : "";

  return `${authors} ${year}. ${paper.title}.${venue}${doi}`.trim();
}

export function formatIeee(paper: JournalPaper): string {
  const authors =
    paper.authors.length === 0
      ? "Anonim"
      : paper.authors.length <= 3
        ? paper.authors.map(formatIeeeAuthor).join(", ")
        : `${formatIeeeAuthor(paper.authors[0])} et al.`;

  const venue = paper.venue ? `, ${paper.venue}` : "";
  const year = paper.year ? `, ${paper.year}` : "";
  const doi = paper.doi ? `, doi: ${paper.doi}` : "";

  return `${authors}, "${paper.title}"${venue}${year}${doi}.`.trim();
}

export function formatBibtex(paper: JournalPaper): string {
  const firstLast =
    paper.authors[0]?.trim().split(/\s+/).pop()?.replace(/[^a-zA-Z0-9]/g, "") ||
    "author";
  const yr = paper.year || "nd";
  const key = `${firstLast.toLowerCase()}${yr}`;

  const lines = [
    `@article{${key},`,
    `  title = {${paper.title}},`,
    paper.authors.length > 0
      ? `  author = {${paper.authors.join(" and ")}},`
      : null,
    paper.venue ? `  journal = {${paper.venue}},` : null,
    paper.year ? `  year = {${paper.year}},` : null,
    paper.doi ? `  doi = {${paper.doi}},` : null,
    paper.landingUrl && !paper.doi ? `  url = {${paper.landingUrl}},` : null,
    `}`,
  ].filter(Boolean);

  return lines.join("\n");
}

export function formatChicago(paper: JournalPaper): string {
  const authors =
    paper.authors.length === 0
      ? "Anonim"
      : paper.authors.length === 1
        ? formatApaAuthor(paper.authors[0])
        : `${formatApaAuthor(paper.authors[0])}, et al.`;
  const cleanAuthors = authors.endsWith(".") ? authors.slice(0, -1) : authors;
  const year = paper.year ? `${paper.year}` : "t.t.";
  const venue = paper.venue ? ` ${paper.venue}` : "";
  const doi = paper.doi ? ` https://doi.org/${paper.doi}` : "";
  return `${cleanAuthors}. ${year}. "${paper.title}."${venue}.${doi}`.trim();
}

export function formatVancouver(paper: JournalPaper): string {
  const authors =
    paper.authors.length === 0
      ? "Anonim"
      : paper.authors.length <= 6
        ? paper.authors
            .map((name) => {
              const parts = name.trim().split(/\s+/);
              if (parts.length <= 1) return name.trim();
              const last = parts[parts.length - 1];
              const initials = parts
                .slice(0, -1)
                .map((p) => p.charAt(0).toUpperCase())
                .join("");
              return `${last} ${initials}`;
            })
            .join(", ")
        : `${paper.authors[0]} et al.`;
  const venue = paper.venue ? ` ${paper.venue}.` : "";
  const year = paper.year ? ` ${paper.year};` : "";
  const doi = paper.doi ? ` doi:${paper.doi}` : "";
  return `${authors}. ${paper.title}.${venue}${year}${doi}`.trim();
}

export function formatCitation(
  paper: JournalPaper,
  format: CitationFormat
): string {
  if (format === "ieee") return formatIeee(paper);
  if (format === "chicago") return formatChicago(paper);
  if (format === "vancouver") return formatVancouver(paper);
  if (format === "bibtex") return formatBibtex(paper);
  return formatApa(paper);
}

export function auditPaperCitation(paper: JournalPaper): {
  complete: boolean;
  missing: string[];
} {
  const missing: string[] = [];
  if (!paper.authors || paper.authors.length === 0) missing.push("Penulis");
  if (!paper.year) missing.push("Tahun terbit");
  if (!paper.venue) missing.push("Nama jurnal");
  if (!paper.doi && !paper.landingUrl) missing.push("Tautan / DOI");
  return {
    complete: missing.length === 0,
    missing,
  };
}

export interface ImportedReference {
  title: string;
  authors: string[];
  year: number | null;
  venue: string | null;
  doi: string | null;
  landingUrl: string | null;
  abstract: string | null;
}

function cleanBibValue(val: string): string {
  return val
    .replace(/^[\s{"']+/, "")
    .replace(/[\s}"',]+$/, "")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseBibtex(content: string): ImportedReference[] {
  const results: ImportedReference[] = [];
  const entries = content.split(/@\w+\s*\{/).slice(1);
  for (const entry of entries) {
    if (results.length >= 30) break;
    const getField = (name: string): string | null => {
      const regex = new RegExp(
        `(?:^|[,\\n])\\s*${name}\\s*=\\s*(\\{(?:[^{}]|\\{[^{}]*\\})*\\}|"[^"]*"|[^,\\n]+)`,
        "i"
      );
      const m = entry.match(regex);
      return m?.[1] ? cleanBibValue(m[1]) : null;
    };
    const title = getField("title");
    if (!title) continue;
    const rawAuthor = getField("author");
    const authors = rawAuthor
      ? rawAuthor
          .split(/\s+and\s+/i)
          .map((a) => a.trim())
          .filter(Boolean)
      : [];
    const rawYear = getField("year");
    const yearNum = rawYear ? Number.parseInt(rawYear, 10) : NaN;
    const year =
      Number.isFinite(yearNum) && yearNum >= 1800 && yearNum <= 2100
        ? yearNum
        : null;
    const venue = getField("journal") || getField("booktitle") || null;
    const doi = getField("doi");
    const landingUrl = getField("url");
    const abstract = getField("abstract");
    results.push({
      title,
      authors,
      year,
      venue,
      doi,
      landingUrl,
      abstract,
    });
  }
  return results;
}

export function parseRis(content: string): ImportedReference[] {
  const results: ImportedReference[] = [];
  const records = content.split(/\nER\s*-\s*/i);
  for (const rec of records) {
    if (results.length >= 30) break;
    const lines = rec.split(/\r?\n/);
    let title: string | null = null;
    const authors: string[] = [];
    let year: number | null = null;
    let venue: string | null = null;
    let doi: string | null = null;
    let landingUrl: string | null = null;
    let abstract: string | null = null;

    for (const line of lines) {
      const m = line.match(/^([A-Z0-9]{2})\s*-\s*(.+)$/);
      if (!m) continue;
      const tag = m[1];
      const val = m[2].trim();
      if (!val) continue;
      if ((tag === "TI" || tag === "T1") && !title) title = val;
      else if (tag === "AU" || tag === "A1") authors.push(val);
      else if ((tag === "PY" || tag === "Y1") && !year) {
        const ym = val.match(/\d{4}/);
        if (ym) {
          const y = Number.parseInt(ym[0], 10);
          if (y >= 1800 && y <= 2100) year = y;
        }
      } else if ((tag === "JO" || tag === "JF" || tag === "T2") && !venue) {
        venue = val;
      } else if (tag === "DO" && !doi) doi = val;
      else if (tag === "UR" && !landingUrl) landingUrl = val;
      else if (tag === "AB" && !abstract) abstract = val;
    }

    if (title) {
      results.push({ title, authors, year, venue, doi, landingUrl, abstract });
    }
  }
  return results;
}

export function parseReferenceFile(
  filename: string,
  content: string
): ImportedReference[] {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".ris") || /^\s*TY\s*-/m.test(content)) {
    return parseRis(content);
  }
  return parseBibtex(content);
}

export function formatRis(paper: JournalPaper): string {
  const lines: string[] = ["TY  - JOUR", `TI  - ${paper.title}`];
  for (const author of paper.authors) {
    if (author.trim()) lines.push(`AU  - ${author.trim()}`);
  }
  if (paper.year) lines.push(`PY  - ${paper.year}`);
  if (paper.venue) lines.push(`JO  - ${paper.venue}`);
  if (paper.doi) lines.push(`DO  - ${paper.doi}`);
  if (paper.landingUrl) lines.push(`UR  - ${paper.landingUrl}`);
  if (paper.abstract) {
    lines.push(`AB  - ${paper.abstract.replace(/\s+/g, " ").trim()}`);
  }
  lines.push("ER  - ");
  return lines.join("\n");
}

export function exportCitationsBib(papers: JournalPaper[]): string {
  return papers.map((p) => formatBibtex(p)).join("\n\n");
}

export function exportCitationsRis(papers: JournalPaper[]): string {
  return papers.map((p) => formatRis(p)).join("\n\n");
}

export function formatRelativeTimeId(isoDate: string): string {
  const time = new Date(isoDate).getTime();
  if (Number.isNaN(time)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (diffSec < 60) return "Baru saja";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay} hr`;
  return new Date(isoDate).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
  });
}
