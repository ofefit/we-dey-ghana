import { describe, expect, it } from "vitest";
import { formatJobLocation, formatPayRange, formatWorkTypes } from "./labels";
import { MAX_JOB_DESCRIPTION_LENGTH, MAX_JOB_TITLE_LENGTH, jobPostSchema } from "./schemas";

const valid = {
  title: "Synthetic bookkeeper",
  description: "Synthetic role description",
  locationType: "region",
  region: "Greater Accra",
  city: "Accra",
  payMin: "15",
  payMax: "25",
  payCurrency: "USD",
  workTypes: ["part_time", "contract"],
  minEducation: "",
};

describe("jobPostSchema", () => {
  it("accepts a complete region-based role and trims text", () => {
    const result = jobPostSchema.safeParse({ ...valid, title: "  Synthetic role  ", city: " Tema " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("Synthetic role");
      expect(result.data.city).toBe("Tema");
      expect(result.data.payMin).toBe(15);
      expect(result.data.minEducation).toBeNull();
    }
  });

  it("accepts a remote role without a region", () => {
    const result = jobPostSchema.safeParse({ ...valid, locationType: "remote", region: "", city: "" });
    expect(result.success).toBe(true);
  });

  it("requires a region for a region-based role", () => {
    const result = jobPostSchema.safeParse({ ...valid, region: "" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === "region")).toBe(true);
    }
  });

  it("rejects a region that is not in Ghana's list", () => {
    expect(jobPostSchema.safeParse({ ...valid, region: "Lagos" }).success).toBe(false);
  });

  it("rejects a minimum pay above the maximum", () => {
    const result = jobPostSchema.safeParse({ ...valid, payMin: "30", payMax: "20" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === "payMax")).toBe(true);
    }
  });

  it("requires both pay amounts", () => {
    expect(jobPostSchema.safeParse({ ...valid, payMin: "" }).success).toBe(false);
    expect(jobPostSchema.safeParse({ ...valid, payMax: "" }).success).toBe(false);
  });

  it("rejects a pay amount that is not a number", () => {
    expect(jobPostSchema.safeParse({ ...valid, payMin: "abc" }).success).toBe(false);
  });

  it("accepts USD and rejects other currencies for now", () => {
    expect(jobPostSchema.safeParse({ ...valid, payCurrency: "USD" }).success).toBe(true);
    expect(jobPostSchema.safeParse({ ...valid, payCurrency: "GBP" }).success).toBe(false);
    expect(jobPostSchema.safeParse({ ...valid, payCurrency: "GHS" }).success).toBe(false);
  });

  it("requires at least one work type", () => {
    expect(jobPostSchema.safeParse({ ...valid, workTypes: [] }).success).toBe(false);
  });

  it("rejects an unknown work type", () => {
    expect(jobPostSchema.safeParse({ ...valid, workTypes: ["weekends"] }).success).toBe(false);
  });

  it("removes duplicate work types", () => {
    const result = jobPostSchema.safeParse({ ...valid, workTypes: ["contract", "contract"] });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.workTypes).toEqual(["contract"]);
    }
  });

  it("accepts an education level and rejects an unknown one", () => {
    expect(jobPostSchema.safeParse({ ...valid, minEducation: "degree" }).success).toBe(true);
    expect(jobPostSchema.safeParse({ ...valid, minEducation: "phd" }).success).toBe(false);
  });

  it("rejects a blank title", () => {
    expect(jobPostSchema.safeParse({ ...valid, title: "   " }).success).toBe(false);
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

describe("job display helpers", () => {
  it("shows remote roles as remote", () => {
    expect(formatJobLocation({ location_type: "remote", region: null, city: null })).toBe("Remote, from anywhere");
  });

  it("shows city and region together when both are set", () => {
    expect(formatJobLocation({ location_type: "region", region: "Ashanti", city: "Kumasi" })).toBe("Kumasi, Ashanti");
  });

  it("shows the region alone when no city is given", () => {
    expect(formatJobLocation({ location_type: "region", region: "Ashanti", city: null })).toBe("Ashanti");
  });

  it("formats a pay range, or returns null when none is entered", () => {
    expect(formatPayRange(15, 25, "USD")).toBe("USD 15 to 25 per hour");
    expect(formatPayRange(null, null, null)).toBeNull();
  });

  it("lists work types, or says not stated when there are none", () => {
    expect(formatWorkTypes(["full_time", "contract"])).toBe("Full time, Contract");
    expect(formatWorkTypes([])).toBe("Not stated");
  });
});
