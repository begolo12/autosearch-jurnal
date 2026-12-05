import { describe, expect, it } from "vitest";
import {
  computeQueryRelevance,
  extractCoreTokens,
  isDoiQuery,
  normalizeAcademicToken,
} from "@/lib/search/query-relevance";

describe("isDoiQuery", () => {
  it("recognizes bare DOIs and doi.org URLs", () => {
    expect(isDoiQuery("10.1038/s41586-023-06221-2")).toBe(true);
    expect(isDoiQuery("https://doi.org/10.1016/j.cell.2024.01.001")).toBe(true);
    expect(isDoiQuery("pembelajaran mesin kesehatan")).toBe(false);
  });
});

describe("normalizeAcademicToken & extractCoreTokens", () => {
  it("normalizes Indonesian and English scientific spelling variants", () => {
    expect(normalizeAcademicToken("deksametason")).toBe(
      normalizeAcademicToken("dexamethasone")
    );
  });

  it("strips Indonesian and English academic stopwords", () => {
    const tokens = extractCoreTokens(
      "Analisis pengaruh pembelajaran mesin terhadap diagnosis diabetes"
    );
    expect(tokens).not.toContain("analisis");
    expect(tokens).not.toContain("pengaruh");
    expect(tokens).toContain("diabetes");
  });
});

describe("computeQueryRelevance", () => {
  it("scores matching paper higher than unrelated paper", () => {
    const match = computeQueryRelevance(
      {
        title: "Deep learning for diabetic retinopathy screening",
        abstract: "Convolutional neural networks detect retinal lesions accurately.",
      },
      "diabetic retinopathy deep learning"
    );
    const unrelated = computeQueryRelevance(
      {
        title: "Quantum chromodynamics in lattice simulations",
        abstract: "Strong nuclear force calculations on supercomputers.",
      },
      "diabetic retinopathy deep learning"
    );
    expect(match.score).toBeGreaterThan(unrelated.score);
  });
});
