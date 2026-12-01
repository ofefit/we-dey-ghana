import { describe, expect, it } from "vitest";
import { MAX_ORGANIZATION_NAME_LENGTH, organizationSchema } from "./schemas";

describe("organizationSchema", () => {
  it("accepts a name and country and trims both", () => {
    const result = organizationSchema.safeParse({ name: "  Synthetic Ltd  ", country: " United Kingdom " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ name: "Synthetic Ltd", country: "United Kingdom" });
    }
  });

  it("turns a blank country into null", () => {
    const result = organizationSchema.safeParse({ name: "Synthetic Ltd", country: "" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.country).toBeNull();
    }
  });

  it("rejects a blank name", () => {
    expect(organizationSchema.safeParse({ name: "   ", country: "" }).success).toBe(false);
  });

  it("rejects a name over the length limit", () => {
    const tooLong = "a".repeat(MAX_ORGANIZATION_NAME_LENGTH + 1);
    expect(organizationSchema.safeParse({ name: tooLong, country: "" }).success).toBe(false);
  });

  it("rejects a country over the length limit", () => {
    expect(organizationSchema.safeParse({ name: "Synthetic Ltd", country: "a".repeat(101) }).success).toBe(false);
  });
});
