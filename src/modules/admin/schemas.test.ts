import { describe, expect, it } from "vitest";
import { jobReviewSchema, MAX_REVIEW_NOTE_LENGTH, reviewDecisionSchema } from "./schemas";

const valid = {
  talentId: "3f2b8c1e-5d4a-4b6e-9f1a-2c3d4e5f6a7b",
  decision: "approve",
  reason: "Synthetic note",
};

describe("reviewDecisionSchema", () => {
  it("accepts a valid decision and keeps the note", () => {
    const result = reviewDecisionSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.reason).toBe("Synthetic note");
    }
  });

  it("turns a blank note into null", () => {
    const result = reviewDecisionSchema.safeParse({ ...valid, reason: "   " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.reason).toBeNull();
    }
  });

  it("accepts reject as a decision", () => {
    expect(reviewDecisionSchema.safeParse({ ...valid, decision: "reject" }).success).toBe(true);
  });

  it("rejects any other decision", () => {
    expect(reviewDecisionSchema.safeParse({ ...valid, decision: "suspend" }).success).toBe(false);
  });

  it("rejects a talent id that is not a UUID", () => {
    expect(reviewDecisionSchema.safeParse({ ...valid, talentId: "not-a-uuid" }).success).toBe(false);
  });

  it("rejects a note over the length limit", () => {
    const tooLong = "a".repeat(MAX_REVIEW_NOTE_LENGTH + 1);
    expect(reviewDecisionSchema.safeParse({ ...valid, reason: tooLong }).success).toBe(false);
  });

  it("accepts a note exactly at the length limit", () => {
    const atLimit = "a".repeat(MAX_REVIEW_NOTE_LENGTH);
    expect(reviewDecisionSchema.safeParse({ ...valid, reason: atLimit }).success).toBe(true);
  });
});

describe("jobReviewSchema", () => {
  const job = { jobId: valid.talentId, decision: "reject", reason: "" };

  it("accepts a job id and decision and turns a blank note into null", () => {
    const result = jobReviewSchema.safeParse(job);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.reason).toBeNull();
    }
  });

  it("rejects a job id that is not a UUID", () => {
    expect(jobReviewSchema.safeParse({ ...job, jobId: "not-a-uuid" }).success).toBe(false);
  });

  it("rejects an unknown decision", () => {
    expect(jobReviewSchema.safeParse({ ...job, decision: "close" }).success).toBe(false);
  });
});
