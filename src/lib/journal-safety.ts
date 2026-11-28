import type { JournalPaper } from "@/lib/types";

const CAUTION_ISSNS = new Set([
  "1475-7192", // International Journal of Psychosocial Rehabilitation
  "0193-4120", // Test Engineering and Management
  "2394-5125", // Journal of Critical Reviews
  "1869-0459", // Talent Development & Excellence
  "0038-111X", // Solid State Technology
  "2515-8260", // European Journal of Molecular & Clinical Medicine
  "2005-4238", // International Journal of Advanced Science and Technology
  "1303-5150", // NeuroQuantology
  "0976-9234", // Journal of Pharmaceutical Negative Results
  "1474-7359", // HIV Nursing
  "2368-7487", // Journal of Survey in Fisheries Sciences
  "1741-8984", // Migration Letters
  "2051-4883", // Kurdish Studies
]);

const CAUTION_TITLES = new Set([
  "international journal of psychosocial rehabilitation",
  "test engineering and management",
  "journal of critical reviews",
  "talent development & excellence",
  "talent development and excellence",
  "solid state technology",
  "european journal of molecular & clinical medicine",
  "european journal of molecular and clinical medicine",
  "international journal of advanced science and technology",
  "neuroquantology",
  "journal of pharmaceutical negative results",
  "hiv nursing",
  "journal of survey in fisheries sciences",
  "migration letters",
  "kurdish studies",
]);

function normalizeIssn(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase().replace(/[^0-9X]/g, "");
  if (cleaned.length !== 8) return null;
  return `${cleaned.slice(0, 4)}-${cleaned.slice(4)}`;
}

export function evaluateJournalSafety(paper: JournalPaper): {
  status: "caution" | "normal";
  label: string;
  detail: string;
} {
  const issn = normalizeIssn(paper.journalMetrics?.issn);
  const venueNorm = (paper.venue || "").trim().toLowerCase().replace(/\s+/g, " ");

  if ((issn && CAUTION_ISSNS.has(issn)) || (venueNorm && CAUTION_TITLES.has(venueNorm))) {
    return {
      status: "caution",
      label: "Perlu Cek Indeksasi",
      detail:
        "Jurnal ini pernah tercatat discontinued/dicabut dari indeksasi. Pastikan status terbarunya di Scopus/SINTA sebelum mengutip.",
    };
  }

  return {
    status: "normal",
    label: "",
    detail: "",
  };
}
