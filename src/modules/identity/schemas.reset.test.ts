import { describe, expect, it } from "vitest";
import { forgotPasswordSchema, newPasswordSchema } from "./schemas";

describe("newPasswordSchema", () => {
  it("accepts a matching password of 12 or more characters", () => {
    expect(newPasswordSchema.safeParse({ password: "synthetic-pass-1", confirm: "synthetic-pass-1" }).success).toBe(
      true,
    );
  });

  it("rejects passwords that do not match", () => {
    const result = newPasswordSchema.safeParse({ password: "synthetic-pass-1", confirm: "synthetic-pass-2" });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["confirm"]);
    }
  });

  it("rejects a password under 12 characters", () => {
    expect(newPasswordSchema.safeParse({ password: "short", confirm: "short" }).success).toBe(false);
  });
});

describe("forgotPasswordSchema", () => {
  it("normalises the email address", () => {
    const result = forgotPasswordSchema.safeParse({ email: "  Person@Example.COM " });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("person@example.com");
    }
  });

  it("rejects an invalid email address", () => {
    expect(forgotPasswordSchema.safeParse({ email: "not-an-email" }).success).toBe(false);
  });
});
