import { describe, expect, it } from "vitest";
import { isDisposableEmail } from "@/lib/auth-security";
import { PdfFetchError, sanitizeFilename, validateSafeExternalUrl } from "@/lib/pdf";
import { getSafeHttpUrl } from "@/lib/url";

describe("validateSafeExternalUrl (SSRF protection)", () => {
  it("allows valid public HTTPS/HTTP academic URLs", () => {
    const parsed = validateSafeExternalUrl("https://arxiv.org/pdf/2301.00001.pdf");
    expect(parsed.hostname).toBe("arxiv.org");
    expect(validateSafeExternalUrl("http://example.org:8080/paper.pdf").port).toBe("8080");
  });

  it("blocks non-HTTP protocols", () => {
    expect(() => validateSafeExternalUrl("file:///etc/passwd")).toThrow(PdfFetchError);
    expect(() => validateSafeExternalUrl("javascript:alert(1)")).toThrow(PdfFetchError);
    expect(() => validateSafeExternalUrl("ftp://example.com/a.pdf")).toThrow(PdfFetchError);
  });

  it("blocks localhost, .local, .internal, and embedded credentials", () => {
    for (const url of [
      "http://localhost/admin",
      "http://sub.localhost:8080/test",
      "http://printer.local/doc.pdf",
      "http://metadata.internal/latest",
      "https://user:pass@arxiv.org/pdf/1.pdf",
      "https://arxiv.org:9000/pdf/1.pdf",
    ]) {
      expect(() => validateSafeExternalUrl(url)).toThrow(PdfFetchError);
    }
  });

  it("blocks private IPv4, loopback, CGNAT, and cloud metadata IPs", () => {
    for (const url of [
      "http://127.0.0.1/secret",
      "http://10.0.0.1/internal",
      "http://172.16.5.4/internal",
      "http://192.168.1.1/router",
      "http://169.254.169.254/latest/meta-data/",
      "http://100.64.0.1/cgnat",
      "http://0.0.0.0/",
    ]) {
      expect(() => validateSafeExternalUrl(url)).toThrow(PdfFetchError);
    }
  });

  it("blocks private and IPv4-mapped IPv6 addresses", () => {
    for (const url of [
      "http://[::1]/",
      "http://[::ffff:127.0.0.1]/",
      "http://[::ffff:7f00:1]/",
      "http://[fe80::1]/",
      "http://[fc00::1]/",
    ]) {
      expect(() => validateSafeExternalUrl(url)).toThrow(PdfFetchError);
    }
  });
});

describe("getSafeHttpUrl", () => {
  it("accepts http and https URLs only", () => {
    expect(getSafeHttpUrl(" https://smartsari.my.id/a ")).toBe("https://smartsari.my.id/a");
    expect(getSafeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(getSafeHttpUrl("data:text/html,<script>")).toBeNull();
    expect(getSafeHttpUrl("")).toBeNull();
    expect(getSafeHttpUrl(null)).toBeNull();
  });
});

describe("sanitizeFilename", () => {
  it("strips unsafe characters and caps length", () => {
    expect(sanitizeFilename("../../../etc/passwd", "pdf")).toBe("etcpasswd.pdf");
    expect(sanitizeFilename("   ", "docx")).toBe("jurnal-akademik.docx");
    expect(sanitizeFilename("Analisis AI: Studi Kasus 2026!", "pdf")).toBe(
      "Analisis-AI-Studi-Kasus-2026.pdf"
    );
  });
});

describe("isDisposableEmail", () => {
  it("flags disposable domains and subdomains", () => {
    expect(isDisposableEmail("test@mailinator.com")).toBe(true);
    expect(isDisposableEmail("test@sub.yopmail.com")).toBe(true);
    expect(isDisposableEmail("peneliti@ugm.ac.id")).toBe(false);
  });
});
