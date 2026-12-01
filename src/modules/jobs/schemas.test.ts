import { describe, expect, it } from "vitest";
import { MAX_JOB_DESCRIPTION_LENGTH, MAX_JOB_TITLE_LENGTH, jobPostSchema } from "./schemas";

const valid = { title: "Synthetic bookkeeper", description: "Synthetic role description" };

describe("jobPostSchema", () => {
  it("accepts a title and description and trims them", () => {
    const result = jobPostSchema.safeParse({ title: "  Synthetic role  ", description: " Details " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ title: "Synthetic role", description: "Details" });
    }
  });

  it("rejects a blank title", () => {
    expect(jobPostSchema.safeParse({ ...valid, title: "   " }).success).toBe(false);
  });

  it("rejects a blank description", () => {
    expect(jobPostSchema.safeParse({ ...valid, description: "" }).success).toBe(false);
  });

  it("rejects a title over the length limit", () => {
    expect(jobPostSchema.safeParse({ ...valid, title: "a".repeat(MAX_JOB_TITLE_LENGTH + 1) }).success).toBe(false);
  });

  it("rejects a description over the length limit", () => {
    expect(
      jobPostSchema.safeParse({ ...valid, description: "a".repeat(MAX_JOB_DESCRIPTION_LENGTH + 1) }).success,
    ).toBe(false);
  });
});
