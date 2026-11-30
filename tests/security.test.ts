import { randomBytes } from "node:crypto";

import { describe, expect, it } from "vitest";

import { decrypt, encrypt } from "@/lib/security/crypto";
import { safeRedirectPath } from "@/lib/security/redirect";
import { detectKind, validateUpload } from "@/lib/security/upload";

describe("encrypt/decrypt", () => {
  const key = randomBytes(32).toString("base64");

  it("round-trips text", () => {
    const secret = "CPF 123.456.789-00 · ação";
    expect(decrypt(encrypt(secret, key), key)).toBe(secret);
  });

  it("uses a random IV (same input, different output)", () => {
    expect(encrypt("x", key)).not.toBe(encrypt("x", key));
  });

  it("rejects tampered ciphertext", () => {
    const payload = encrypt("valor", key);
    const parts = payload.split(".");
    parts[3] = Buffer.from("outro").toString("base64url");
    expect(() => decrypt(parts.join("."), key)).toThrow();
  });

  it("rejects the wrong key", () => {
    expect(() => decrypt(encrypt("valor", key), randomBytes(32).toString("base64"))).toThrow();
  });
});

describe("safeRedirectPath", () => {
  it.each([
    ["/app/documents?page=2", "/app/documents?page=2"],
    ["/app", "/app"],
  ])("keeps same-site path %s", (input, expected) => {
    expect(safeRedirectPath(input)).toBe(expected);
  });

  it.each(["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", "/\tevil", "", null, 42])(
    "blocks %s",
    (input) => {
      expect(safeRedirectPath(input)).toBe("/app");
    },
  );
});

describe("upload validation", () => {
  const file = (bytes: number[] | string, name = "f") =>
    new File([typeof bytes === "string" ? bytes : new Uint8Array(bytes)], name);

  it("detects by content, not by name", () => {
    expect(detectKind(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe("pdf");
    expect(detectKind(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe("png");
    expect(detectKind(new TextEncoder().encode("olá mundo"))).toBe("text");
    expect(detectKind(new Uint8Array([0x00, 0xff, 0x10]))).toBeNull();
  });

  it("rejects a binary renamed to .txt", async () => {
    const result = await validateUpload(file([0x4d, 0x5a, 0x00, 0x90], "malware.txt"), {
      maxBytes: 1024,
      allowed: ["text"],
    });
    expect(result.ok).toBe(false);
  });

  it("rejects files over the limit and empty files", async () => {
    expect((await validateUpload(file("a".repeat(2048)), { maxBytes: 1024, allowed: ["text"] })).ok).toBe(false);
    expect((await validateUpload(file(""), { maxBytes: 1024, allowed: ["text"] })).ok).toBe(false);
  });

  it("accepts valid text", async () => {
    const result = await validateUpload(file("conteúdo válido"), { maxBytes: 1024, allowed: ["text"] });
    expect(result.ok && result.kind).toBe("text");
  });
});
