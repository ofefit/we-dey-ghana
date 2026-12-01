/** Largest resume accepted. Matches the storage bucket limit. */
export const RESUME_MAX_BYTES = 5 * 1024 * 1024;

export const DOCX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** "%PDF-" at the start of every PDF file. */
const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d];

/** "PK" plus two control bytes at the start of every ZIP-based file, including .docx. */
const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04];

/** Present inside every genuine Word document, where the main text lives. */
const DOCX_MARKER = "word/document.xml";

export type ResumeCheck =
  | { ok: true; mimeType: string; extension: "pdf" | "docx" }
  | { ok: false; message: string };

/**
 * Decides the file type from its contents, not its name or the type the browser
 * reports, since both can be wrong or faked. Size is checked first.
 */
export function checkResume(sizeBytes: number, bytes: Uint8Array): ResumeCheck {
  if (sizeBytes <= 0) {
    return { ok: false, message: "The file is empty." };
  }
  if (sizeBytes > RESUME_MAX_BYTES) {
    return { ok: false, message: "Resume must be 5 MB or smaller." };
  }
  if (startsWith(bytes, PDF_SIGNATURE)) {
    return { ok: true, mimeType: "application/pdf", extension: "pdf" };
  }
  if (startsWith(bytes, ZIP_SIGNATURE) && containsAscii(bytes, DOCX_MARKER)) {
    return { ok: true, mimeType: DOCX_MIME_TYPE, extension: "docx" };
  }
  return { ok: false, message: "Upload a PDF or Word (.docx) file." };
}

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false;
  return signature.every((byte, index) => bytes[index] === byte);
}

function containsAscii(bytes: Uint8Array, text: string): boolean {
  const needle = new TextEncoder().encode(text);
  for (let start = 0; start + needle.length <= bytes.length; start++) {
    let matched = true;
    for (let offset = 0; offset < needle.length; offset++) {
      if (bytes[start + offset] !== needle[offset]) {
        matched = false;
        break;
      }
    }
    if (matched) return true;
  }
  return false;
}
