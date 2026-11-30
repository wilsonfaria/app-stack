/**
 * Upload validation. The browser-reported MIME type and file name are not trusted:
 * the decision comes from size limits and the file's first bytes (magic numbers).
 */
export type AllowedKind = "pdf" | "png" | "jpeg" | "webp" | "text";

export type UploadCheck = { ok: true; kind: AllowedKind; bytes: Uint8Array } | { ok: false; reason: string };

const SIGNATURES: Record<Exclude<AllowedKind, "text">, (b: Uint8Array) => boolean> = {
  pdf: (b) => b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46, // %PDF
  png: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  jpeg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  webp: (b) =>
    b[0] === 0x52 &&
    b[1] === 0x49 &&
    b[2] === 0x46 &&
    b[3] === 0x46 &&
    b[8] === 0x57 &&
    b[9] === 0x45 &&
    b[10] === 0x42 &&
    b[11] === 0x50,
};

function isUtf8Text(bytes: Uint8Array): boolean {
  if (bytes.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

export function detectKind(bytes: Uint8Array): AllowedKind | null {
  for (const [kind, matches] of Object.entries(SIGNATURES)) {
    if (matches(bytes)) return kind as AllowedKind;
  }
  return isUtf8Text(bytes) ? "text" : null;
}

export async function validateUpload(
  file: File,
  opts: { maxBytes: number; allowed: AllowedKind[] },
): Promise<UploadCheck> {
  if (file.size === 0) return { ok: false, reason: "O arquivo está vazio." };
  if (file.size > opts.maxBytes) {
    return { ok: false, reason: `O arquivo passa do limite de ${Math.round(opts.maxBytes / 1024 / 1024)} MB.` };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = detectKind(bytes);
  if (!kind || !opts.allowed.includes(kind)) {
    return { ok: false, reason: "Tipo de arquivo não permitido." };
  }
  return { ok: true, kind, bytes };
}

/** Safe storage name: never reuse the user's file name on disk or in object storage. */
export function storageKey(kind: AllowedKind): string {
  const ext = { pdf: "pdf", png: "png", jpeg: "jpg", webp: "webp", text: "txt" }[kind];
  return `${crypto.randomUUID()}.${ext}`;
}
