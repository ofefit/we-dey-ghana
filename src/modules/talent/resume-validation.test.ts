import { describe, expect, it } from "vitest";
import { checkResume, RESUME_MAX_BYTES } from "./resume-validation";

const encode = (text: string) => new TextEncoder().encode(text);

const syntheticPdf = encode("%PDF-1.7\nsynthetic test resume\n");
const syntheticDocx = new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...encode("word/document.xml")]);
const zipWithoutWord = new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...encode("archive/other.xml")]);

describe("checkResume", () => {
  it("accepts a PDF by its contents", () => {
    const result = checkResume(syntheticPdf.length, syntheticPdf);
    expect(result).toEqual({ ok: true, mimeType: "application/pdf", extension: "pdf" });
  });

  it("accepts a Word document by its contents", () => {
    const result = checkResume(syntheticDocx.length, syntheticDocx);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.extension).toBe("docx");
  });

  it("rejects a ZIP archive that is not a Word document", () => {
    expect(checkResume(zipWithoutWord.length, zipWithoutWord).ok).toBe(false);
  });

  it("rejects unrelated content even if it is named like a resume", () => {
    const image = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
    expect(checkResume(image.length, image).ok).toBe(false);
  });

  it("rejects an empty file", () => {
    expect(checkResume(0, new Uint8Array()).ok).toBe(false);
  });

  it("rejects a file over the size limit", () => {
    expect(checkResume(RESUME_MAX_BYTES + 1, syntheticPdf).ok).toBe(false);
  });

  it("accepts a file exactly at the size limit", () => {
    expect(checkResume(RESUME_MAX_BYTES, syntheticPdf).ok).toBe(true);
  });
});
