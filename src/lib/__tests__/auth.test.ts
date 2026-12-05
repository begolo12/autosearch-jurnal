import { describe, expect, it } from "vitest";
import {
  hashPassword,
  signAuthToken,
  verifyAuthToken,
  verifyAuthTokenPayload,
  verifyPassword,
} from "@/lib/auth";

describe("password hashing", () => {
  it("hashes and verifies matching passwords with unique salts", () => {
    const h1 = hashPassword("RahasiaKuat#2026");
    const h2 = hashPassword("RahasiaKuat#2026");
    expect(h1).not.toBe(h2);
    expect(verifyPassword("RahasiaKuat#2026", h1)).toBe(true);
    expect(verifyPassword("SalahPassword", h1)).toBe(false);
    expect(verifyPassword("RahasiaKuat#2026", "invalid-format")).toBe(false);
  });
});

describe("auth token signing & verification", () => {
  const userId = "123e4567-e89b-12d3-a456-426614174000";

  it("signs and verifies valid v2 token payloads", () => {
    const token = signAuthToken(userId, 3);
    const payload = verifyAuthTokenPayload(token);
    expect(payload).toEqual({ userId, tokenVersion: 3 });
    expect(verifyAuthToken(token)).toBe(userId);
  });

  it("rejects tampered, malformed, or empty tokens", () => {
    const token = signAuthToken(userId, 1);
    const tampered = `${token.slice(0, -2)}xx`;
    expect(verifyAuthTokenPayload(tampered)).toBeNull();
    expect(verifyAuthTokenPayload("v1.abc.def")).toBeNull();
    expect(verifyAuthTokenPayload(undefined)).toBeNull();
  });
});
