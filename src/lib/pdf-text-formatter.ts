export type FormattedDocBlock =
  | { type: "heading"; id: string; level: 2 | 3; text: string }
  | { type: "abstract"; id: string; label: string; paragraphs: string[] }
  | { type: "keywords"; label: string; items: string[] }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "caption"; label: string; text: string }
  | { type: "reference_list"; items: string[] }
  | { type: "note"; text: string };

export interface FormattedPdfDocument {
  blocks: FormattedDocBlock[];
  sections: Array<{ id: string; label: string }>;
  wordCount: number;
  readingMinutes: number;
  plainText: string;
}

const COMPOUND_HYPHEN_PREFIXES = new Set([
  "non",
  "pre",
  "co",
  "re",
  "e",
  "anti",
  "self",
  "cross",
  "real",
  "multi",
  "sub",
  "inter",
  "post",
  "micro",
  "macro",
  "meta",
  "semi",
  "high",
  "low",
  "two",
  "one",
  "three",
  "well",
  "open",
  "long",
  "short",
  "full",
  "data",
  "user",
  "hand",
  "start",
  "end",
  "mid",
  "up",
  "out",
  "over",
  "under",
  "in",
  "on",
  "off",
  "by",
  "bi",
  "tri",
  "de",
  "ex",
  "pro",
  "neo",
  "bio",
  "geo",
  "tele",
  "auto",
  "decision",
  "evidence",
  "patient",
  "machine",
  "deep",
  "time",
  "cost",
  "risk",
  "state",
]);

const KNOWN_SECTION_HEADINGS = new Set([
  "abstract",
  "abstrak",
  "introduction",
  "pendahuluan",
  "background",
  "latar belakang",
  "literature review",
  "tinjauan pustaka",
  "landasan teori",
  "kajian pustaka",
  "theoretical framework",
  "kerangka teori",
  "methods",
  "methodology",
  "materials and methods",
  "research method",
  "research methods",
  "metode",
  "metode penelitian",
  "metodologi",
  "metodologi penelitian",
  "results",
  "findings",
  "results and discussion",
  "hasil",
  "hasil penelitian",
  "hasil dan pembahasan",
  "pembahasan",
  "discussion",
  "conclusion",
  "conclusions",
  "kesimpulan",
  "simpulan",
  "kesimpulan dan saran",
  "saran",
  "limitations",
  "acknowledgments",
  "acknowledgements",
  "ucapan terima kasih",
  "funding",
  "data availability",
  "code availability",
  "author contributions",
  "competing interests",
  "conflict of interest",
  "ethics",
  "references",
  "daftar pustaka",
  "bibliography",
  "appendix",
  "lampiran",
]);

const PRESERVED_ACRONYMS = new Set([
  "UMKM",
  "QRIS",
  "AI",
  "ML",
  "DL",
  "NLP",
  "MRI",
  "CT",
  "DNA",
  "RNA",
  "GDP",
  "ROI",
  "SME",
  "MSME",
  "COVID-19",
  "IOT",
  "UK",
  "US",
  "USA",
  "ID",
  "WHO",
  "CPRD",
  "GDPR",
  "BN",
  "BNS",
  "KMGD",
  "UPT",
  "API",
  "PDF",
  "SINTA",
]);

const SMALL_TITLE_WORDS = new Set([
  "dan",
  "atau",
  "di",
  "ke",
  "dari",
  "yang",
  "pada",
  "untuk",
  "and",
  "or",
  "of",
  "in",
  "on",
  "the",
  "for",
  "to",
  "with",
  "by",
]);

function normalizeLigaturesAndSpaces(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\u00A0/g, " ")
    .replace(/\u00AD/g, "")
    .replace(/ﬁ/g, "fi")
    .replace(/ﬂ/g, "fl")
    .replace(/ﬀ/g, "ff")
    .replace(/ﬃ/g, "ffi")
    .replace(/ﬄ/g, "ffl");
}

function normalizeForFreq(line: string): string {
  return line
    .toLowerCase()
    .replace(/\d+/g, "#")
    .replace(/\s+/g, " ")
    .trim();
}

function stripHeadingNumberPrefix(line: string): string {
  return line
    .replace(/^(?:[IVX]+\.|[A-Z]\.|\d+(?:\.\d+)*\.?)\s+/, "")
    .trim();
}

function isKnownSectionHeading(line: string): boolean {
  const cleaned = stripHeadingNumberPrefix(line)
    .replace(/[:.\s]+$/, "")
    .toLowerCase();
  return KNOWN_SECTION_HEADINGS.has(cleaned);
}

function isNumberedSubHeading(line: string): boolean {
  if (line.length < 5 || line.length > 85) return false;
  if (/[.?!]$/.test(line)) return false;
  return /^\d+\.\d+(?:\.\d+)?\.?\s+[A-ZÀ-ÿ]/.test(line);
}

function toEditorialTitleCase(raw: string): string {
  const trimmed = raw.replace(/\s+/g, " ").trim();
  const letters = trimmed.replace(/[^A-Za-zÀ-ÿ]/g, "");
  const isMostlyUpper =
    letters.length >= 3 &&
    letters.replace(/[^A-ZÀ-Ý]/g, "").length / letters.length >= 0.8;

  if (!isMostlyUpper) return trimmed;

  return trimmed
    .split(" ")
    .map((word, idx) => {
      const upper = word.toUpperCase();
      if (PRESERVED_ACRONYMS.has(upper)) return upper;
      const lower = word.toLowerCase();
      if (idx > 0 && SMALL_TITLE_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

function joinWrappedLines(prev: string, next: string): string {
  const a = prev.trimEnd();
  const b = next.trimStart();
  if (!a) return b;
  if (!b) return a;

  const hyphenMatch = a.match(/([A-Za-zÀ-ÿ]{2,})-$/);
  if (hyphenMatch && /^[a-zà-ÿ]/.test(b)) {
    const stem = hyphenMatch[1].toLowerCase();
    if (COMPOUND_HYPHEN_PREFIXES.has(stem)) {
      return `${a}${b}`;
    }
    return `${a.slice(0, -1)}${b}`;
  }

  return `${a} ${b}`.replace(/[ \t]{2,}/g, " ");
}

function isRunningNoiseLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;

  // Standalone page numbers
  if (/^\d{1,4}$/.test(trimmed)) return true;
  if (/^[-–—]\s*\d{1,4}\s*[-–—]$/.test(trimmed)) return true;
  if (/^(?:Page|Halaman|Hal\.?)\s+\d+(?:\s*(?:of|dari|\/)\s*\d+)?$/i.test(trimmed)) {
    return true;
  }

  // Journal metadata banners & running DOI/ISSN strips
  if (/^(?:[ep]-?)?ISSN\s*[:：]/i.test(trimmed)) return true;
  if (/^DOI\s*[:：]\s*10\./i.test(trimmed)) return true;
  if (/;\s*https?:\/\/(?:dx\.)?doi\.org\//i.test(trimmed)) return true;
  if (
    /^(?:ARTICLE\s+OPEN|OPEN\s+ACCESS|RESEARCH\s+ARTICLE|ORIGINAL\s+ARTICLE|REVIEW\s+ARTICLE|BRIEF\s+COMMUNICATION)$/i.test(
      trimmed
    )
  ) {
    return true;
  }
  if (/^Vol(?:ume)?\.?\s*\d+[\s,;]+No\.?\s*\d+/i.test(trimmed) && trimmed.length < 95) {
    return true;
  }

  // OJS running footer e.g. "Hubungan Penggunaan Qris...– Haryanti 29"
  if (/\.\.\.\s*[–—-]\s*[A-Za-zÀ-ÿ .,]+\s+\d{1,4}$/.test(trimmed)) {
    return true;
  }
  if (/ISSN\s*[:：]\s*\d{4}-\d{3}[\dX]/i.test(trimmed) && trimmed.length < 110) {
    return true;
  }

  return false;
}

function wordOverlapRatio(line: string, target: string): number {
  const tokenize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9à-ÿ\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 3);

  const a = tokenize(line);
  const b = new Set(tokenize(target));
  if (a.length === 0 || b.size === 0) return 0;
  let hits = 0;
  for (const w of a) {
    if (b.has(w)) hits += 1;
  }
  return hits / a.length;
}

function isSentenceTerminal(line: string): boolean {
  return /[.?!]["”’')\]\d]*$/.test(line.trim());
}

function makeSectionId(label: string, index: number): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  return `pdf-sec-${index}-${slug || "bagian"}`;
}

export function formatExtractedPdfText(
  rawText: string,
  meta?: { title?: string; venue?: string }
): FormattedPdfDocument {
  const normalized = normalizeLigaturesAndSpaces(rawText);
  const rawLines = normalized.split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim());

  // 1. Identify repeated running headers/footers
  const freq = new Map<string, number>();
  for (const line of rawLines) {
    if (!line || line.length > 115) continue;
    if (isKnownSectionHeading(line)) continue;
    const key = normalizeForFreq(line);
    if (key.length < 4) continue;
    freq.set(key, (freq.get(key) ?? 0) + 1);
  }

  const filteredLines: string[] = [];
  for (const line of rawLines) {
    if (!line) {
      filteredLines.push("");
      continue;
    }
    if (isRunningNoiseLine(line)) continue;
    const key = normalizeForFreq(line);
    if (line.length <= 115 && (freq.get(key) ?? 0) >= 2 && !isKnownSectionHeading(line)) {
      continue;
    }
    filteredLines.push(line);
  }

  // 2. Trim duplicated front-matter before first section heading
  const cleanedLines: string[] = [];
  let seenFirstHeading = false;
  for (let i = 0; i < filteredLines.length; i++) {
    const line = filteredLines[i];
    if (!seenFirstHeading && i < 14 && line) {
      if (isKnownSectionHeading(line)) {
        seenFirstHeading = true;
        cleanedLines.push(line);
        continue;
      }
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(line)) continue;
      if (/\d+\s*✉/.test(line)) continue;
      if (meta?.title && wordOverlapRatio(line, meta.title) >= 0.55) continue;
      if (meta?.venue && wordOverlapRatio(line, meta.venue) >= 0.75) continue;
    }
    cleanedLines.push(line);
  }

  // 3. Compute median body line length for statistical paragraph break detection
  const bodyLengths = cleanedLines
    .filter(
      (l) =>
        l.length >= 28 &&
        !isKnownSectionHeading(l) &&
        !isNumberedSubHeading(l) &&
        !/^(Keywords?|Kata\s+kunci|Key\s+words|Index\s+Terms)\s*[:：]/i.test(l)
    )
    .map((l) => l.length)
    .sort((a, b) => a - b);

  const rawMedian =
    bodyLengths.length > 0
      ? bodyLengths[Math.floor(bodyLengths.length * 0.5)]
      : 68;
  const medianLineLen = Math.max(42, Math.min(95, rawMedian));

  // 4. Parse structured blocks
  const blocks: FormattedDocBlock[] = [];
  const sections: Array<{ id: string; label: string }> = [];
  let sectionCounter = 0;

  let mode: "body" | "abstract" | "references" = "body";
  let abstractLabel = "Abstrak";
  let abstractId = "";
  let abstractParagraphs: string[] = [];
  let currentPara = "";
  let listBuffer: { ordered: boolean; items: string[] } | null = null;
  let refItems: string[] = [];
  let currentRef = "";

  const flushParagraph = () => {
    const text = currentPara.trim();
    currentPara = "";
    if (!text) return;
    if (mode === "abstract") {
      abstractParagraphs.push(text);
    } else {
      blocks.push({ type: "paragraph", text });
    }
  };

  const flushAbstract = () => {
    flushParagraph();
    if (abstractParagraphs.length > 0) {
      blocks.push({
        type: "abstract",
        id: abstractId || makeSectionId(abstractLabel, ++sectionCounter),
        label: abstractLabel,
        paragraphs: [...abstractParagraphs],
      });
    }
    abstractParagraphs = [];
    abstractId = "";
    mode = "body";
  };

  const flushList = () => {
    if (listBuffer && listBuffer.items.length > 0) {
      blocks.push({
        type: "list",
        ordered: listBuffer.ordered,
        items: listBuffer.items,
      });
    }
    listBuffer = null;
  };

  const flushReferences = () => {
    if (currentRef.trim()) {
      refItems.push(currentRef.trim());
      currentRef = "";
    }
    if (refItems.length > 0) {
      blocks.push({ type: "reference_list", items: [...refItems] });
      refItems = [];
    }
  };

  for (let i = 0; i < cleanedLines.length; i++) {
    const line = cleanedLines[i];

    // Blank line flushes current paragraph or list
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }

    // Truncation note
    if (/^\[Catatan:.*\]$/i.test(line)) {
      if (mode === "abstract") flushAbstract();
      if (mode === "references") flushReferences();
      flushParagraph();
      flushList();
      blocks.push({ type: "note", text: line.slice(1, -1).trim() });
      continue;
    }

    // Known section heading
    if (isKnownSectionHeading(line)) {
      if (mode === "abstract") flushAbstract();
      if (mode === "references") flushReferences();
      flushParagraph();
      flushList();

      const label = toEditorialTitleCase(line.replace(/[:.\s]+$/, ""));
      const lowerBase = stripHeadingNumberPrefix(line)
        .replace(/[:.\s]+$/, "")
        .toLowerCase();
      const id = makeSectionId(label, ++sectionCounter);

      if (lowerBase === "abstract" || lowerBase === "abstrak") {
        mode = "abstract";
        abstractLabel = label;
        abstractId = id;
        sections.push({ id, label });
      } else if (
        lowerBase === "references" ||
        lowerBase === "daftar pustaka" ||
        lowerBase === "bibliography"
      ) {
        mode = "references";
        blocks.push({ type: "heading", id, level: 2, text: label });
        sections.push({ id, label });
      } else {
        mode = "body";
        blocks.push({ type: "heading", id, level: 2, text: label });
        sections.push({ id, label });
      }
      continue;
    }

    // Inside references section
    if (mode === "references") {
      const startsNewRef =
        /^(?:\[\d+\]|\d+\.)\s+/.test(line) ||
        (currentRef.length > 40 &&
          /[.?!]$/.test(currentRef) &&
          /^[A-ZÀ-ÿ][a-zA-ZÀ-ÿ'-]+,\s+[A-Z]/.test(line));
      if (startsNewRef && currentRef.trim()) {
        refItems.push(currentRef.trim());
        currentRef = line;
      } else {
        currentRef = currentRef ? joinWrappedLines(currentRef, line) : line;
      }
      continue;
    }

    // Keywords line
    const kwMatch = line.match(
      /^(Keywords?|Kata\s+kunci|Key\s+words|Index\s+Terms)\s*[:：]\s*(.+)$/i
    );
    if (kwMatch) {
      if (mode === "abstract") flushAbstract();
      flushParagraph();
      flushList();

      let kwBody = kwMatch[2].trim();
      while (
        i + 1 < cleanedLines.length &&
        cleanedLines[i + 1] &&
        !isKnownSectionHeading(cleanedLines[i + 1]) &&
        !/[.]$/.test(kwBody) &&
        cleanedLines[i + 1].length < 75
      ) {
        i += 1;
        kwBody = joinWrappedLines(kwBody, cleanedLines[i]);
      }

      const items = kwBody
        .replace(/\.$/, "")
        .split(/[;,]/)
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
      if (items.length > 0) {
        blocks.push({
          type: "keywords",
          label: kwMatch[1].toLowerCase().includes("kata")
            ? "Kata kunci"
            : "Keywords",
          items,
        });
      }
      continue;
    }

    // Numbered sub-heading
    if (mode === "body" && isNumberedSubHeading(line)) {
      flushParagraph();
      flushList();
      const label = toEditorialTitleCase(line);
      const id = makeSectionId(label, ++sectionCounter);
      blocks.push({ type: "heading", id, level: 3, text: label });
      continue;
    }

    // Figure / Table caption
    const capMatch = line.match(
      /^((?:Fig\.?|Figure|Table|Gambar|Tabel)\s+\d+[A-Za-z]?[.:])\s*(.+)$/i
    );
    if (mode === "body" && capMatch) {
      flushParagraph();
      flushList();
      let capText = capMatch[2].trim();
      while (
        i + 1 < cleanedLines.length &&
        cleanedLines[i + 1] &&
        !isKnownSectionHeading(cleanedLines[i + 1]) &&
        !isSentenceTerminal(capText) &&
        capText.length < 280
      ) {
        i += 1;
        capText = joinWrappedLines(capText, cleanedLines[i]);
      }
      blocks.push({
        type: "caption",
        label: capMatch[1].trim(),
        text: capText,
      });
      continue;
    }

    // Bullet / Ordered list items (body only)
    const bulletMatch = line.match(/^[•▪◦‣●■-]\s+(.+)$/);
    const orderedMatch =
      mode === "body" && !currentPara
        ? line.match(/^(?:(\d+)[.)]|([a-z])[.)]|\((\d+)\))\s+(.+)$/)
        : null;

    if (mode === "body" && bulletMatch) {
      flushParagraph();
      if (!listBuffer || listBuffer.ordered) {
        flushList();
        listBuffer = { ordered: false, items: [] };
      }
      listBuffer.items.push(bulletMatch[1].trim());
      continue;
    }
    if (mode === "body" && orderedMatch) {
      flushParagraph();
      if (!listBuffer || !listBuffer.ordered) {
        flushList();
        listBuffer = { ordered: true, items: [] };
      }
      listBuffer.items.push(orderedMatch[4].trim());
      continue;
    }

    // Continuation of active list item
    if (listBuffer && listBuffer.items.length > 0) {
      const lastIdx = listBuffer.items.length - 1;
      listBuffer.items[lastIdx] = joinWrappedLines(
        listBuffer.items[lastIdx],
        line
      );
      if (isSentenceTerminal(line) && line.length < medianLineLen * 0.84) {
        flushList();
      }
      continue;
    }

    // Standard prose reflow
    currentPara = currentPara ? joinWrappedLines(currentPara, line) : line;

    const endsSentence = isSentenceTerminal(line);
    const isShortLineBreak = endsSentence && line.length < medianLineLen * 0.84;
    const isLongParaBreak = endsSentence && currentPara.length >= 780;

    if (isShortLineBreak || isLongParaBreak) {
      flushParagraph();
    }
  }

  if (mode === "abstract") flushAbstract();
  if (mode === "references") flushReferences();
  flushParagraph();
  flushList();

  // Build clean plainText for copying & compute reading stats
  const plainParts: string[] = [];
  for (const b of blocks) {
    if (b.type === "heading") {
      plainParts.push(b.text);
    } else if (b.type === "abstract") {
      plainParts.push(`${b.label}\n${b.paragraphs.join("\n\n")}`);
    } else if (b.type === "keywords") {
      plainParts.push(`${b.label}: ${b.items.join(", ")}`);
    } else if (b.type === "paragraph") {
      plainParts.push(b.text);
    } else if (b.type === "list") {
      plainParts.push(
        b.items
          .map((item, idx) => (b.ordered ? `${idx + 1}. ${item}` : `- ${item}`))
          .join("\n")
      );
    } else if (b.type === "caption") {
      plainParts.push(`${b.label} ${b.text}`);
    } else if (b.type === "reference_list") {
      plainParts.push(b.items.join("\n"));
    }
  }

  const plainText = plainParts.join("\n\n").trim();
  const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
  const readingMinutes = Math.max(1, Math.round(wordCount / 210));

  return {
    blocks,
    sections,
    wordCount,
    readingMinutes,
    plainText,
  };
}
