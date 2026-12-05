import { describe, expect, it } from "vitest";
import {
  exportCitationsBib,
  exportCitationsRis,
  formatApa,
  formatIeee,
} from "@/lib/citation";
import type { JournalPaper } from "@/lib/types";

const samplePaper: JournalPaper = {
  paperKey: "openalex:W123",
  title: "Machine Learning in Clinical Triage",
  authors: ["Budi Santoso", "Siti Aminah"],
  year: 2025,
  venue: "Journal of Medical Informatics",
  source: "openalex",
  abstract: "Sample abstract.",
  pdfUrl: "https://example.org/paper.pdf",
  landingUrl: "https://example.org/paper",
  doi: "10.1000/jmi.2025.01",
  citations: 42,
  openAccess: true,
};

describe("citation formatters", () => {
  it("formats APA and IEEE citations accurately", () => {
    const apa = formatApa(samplePaper);
    expect(apa).toContain("Santoso, B., & Aminah, S.");
    expect(apa).toContain("(2025)");
    expect(apa).toContain("https://doi.org/10.1000/jmi.2025.01");

    const ieee = formatIeee(samplePaper);
    expect(ieee).toContain("B. Santoso, S. Aminah");
    expect(ieee).toContain("2025");
  });

  it("exports valid BibTeX and RIS entries", () => {
    const bib = exportCitationsBib([samplePaper]);
    expect(bib).toContain("@article{");
    expect(bib).toContain("title = {Machine Learning in Clinical Triage}");

    const ris = exportCitationsRis([samplePaper]);
    expect(ris).toContain("TY  - JOUR");
    expect(ris).toContain("DO  - 10.1000/jmi.2025.01");
    expect(ris).toContain("ER  -");
  });
});
