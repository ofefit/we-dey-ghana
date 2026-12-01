import { describe, expect, it } from "vitest";
import { fieldErrorsFrom } from "@/shared/validation/field-errors";
import { signInSchema, signUpSchema } from "./schemas";

const validSignUp = {
  email: "  Talent@Example.com ",
  password: "correct horse battery",
  fullName: "Synthetic Talent",
  role: "talent",
};

describe("signUpSchema", () => {
  it("normalises the email address and accepts valid input", () => {
    const result = signUpSchema.safeParse(validSignUp);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("talent@example.com");
    }
  });

  it("rejects passwords shorter than 12 characters", () => {
    const result = signUpSchema.safeParse({ ...validSignUp, password: "short pass" });
    expect(result.success).toBe(false);
  });

  it("rejects passwords longer than 72 bytes", () => {
    const result = signUpSchema.safeParse({ ...validSignUp, password: "a".repeat(73) });
    expect(result.success).toBe(false);
  });

  it("rejects multibyte passwords that exceed 72 bytes even when under 72 characters", () => {
    // 37 characters, each 2 bytes in UTF-8: 74 bytes total.
    const result = signUpSchema.safeParse({ ...validSignUp, password: "é".repeat(37) });
    expect(result.success).toBe(false);
  });

  it("only allows the talent and client roles at sign-up", () => {
    const result = signUpSchema.safeParse({ ...validSignUp, role: "admin" });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid email address", () => {
    const result = signUpSchema.safeParse({ ...validSignUp, email: "not-an-email" });
    expect(result.success).toBe(false);
  });

  it("returns one readable message per field", () => {
    const result = signUpSchema.safeParse({ ...validSignUp, email: "bad", password: "short" });
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = fieldErrorsFrom(result.error);
      expect(errors.email).toBeTruthy();
      expect(errors.password).toBeTruthy();
    }
  });
});

describe("signInSchema", () => {
  it("requires a password", () => {
    const result = signInSchema.safeParse({ email: "talent@example.com", password: "" });
    expect(result.success).toBe(false);
  });

  it("accepts a valid email and password", () => {
    const result = signInSchema.safeParse({
      email: "talent@example.com",
      password: "correct horse battery",
    });
    expect(result.success).toBe(true);
  });
});
