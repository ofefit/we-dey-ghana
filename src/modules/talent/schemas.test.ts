import { describe, expect, it } from "vitest";
import { talentProfileSchema } from "./schemas";

const valid = {
  headline: "Synthetic headline",
  bio: "Synthetic bio",
  availability: "full_time",
  hourlyRate: "25.50",
};

describe("talentProfileSchema", () => {
  it("accepts a complete profile and converts the rate to a number", () => {
    const result = talentProfileSchema.safeParse(valid);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.hourlyRate).toBe(25.5);
    }
  });

  it("turns blank optional fields into null", () => {
    const result = talentProfileSchema.safeParse({
      headline: "",
      bio: "",
      availability: "",
      hourlyRate: "",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ headline: null, bio: null, availability: null, hourlyRate: null });
    }
  });

  it("rejects a headline over 150 characters", () => {
    expect(talentProfileSchema.safeParse({ ...valid, headline: "a".repeat(151) }).success).toBe(false);
  });

  it("rejects an unknown availability option", () => {
    expect(talentProfileSchema.safeParse({ ...valid, availability: "weekends" }).success).toBe(false);
  });

  it("rejects a rate that is not a number", () => {
    expect(talentProfileSchema.safeParse({ ...valid, hourlyRate: "abc" }).success).toBe(false);
  });

  it("rejects a negative rate", () => {
    expect(talentProfileSchema.safeParse({ ...valid, hourlyRate: "-5" }).success).toBe(false);
  });

  it("rejects a rate above the maximum", () => {
    expect(talentProfileSchema.safeParse({ ...valid, hourlyRate: "1001" }).success).toBe(false);
  });
});
