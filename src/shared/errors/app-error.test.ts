import { describe, expect, it } from "vitest";
import { AppError, toAppError } from "./app-error";

describe("AppError", () => {
  it("maps each error code to its HTTP status", () => {
    expect(new AppError("VALIDATION_FAILED", "Bad input").status).toBe(400);
    expect(new AppError("UNAUTHENTICATED", "Sign in").status).toBe(401);
    expect(new AppError("FORBIDDEN", "No access").status).toBe(403);
    expect(new AppError("NOT_FOUND", "Missing").status).toBe(404);
    expect(new AppError("INTERNAL_ERROR", "Oops").status).toBe(500);
  });

  it("exposes only the public message in the response body", () => {
    const err = new AppError("NOT_FOUND", "Job not found", {
      cause: new Error("SELECT * FROM jobs WHERE id = 'secret-internal-id'"),
    });
    expect(err.toResponseBody()).toEqual({
      error: { code: "NOT_FOUND", message: "Job not found" },
    });
    expect(JSON.stringify(err.toResponseBody())).not.toContain("secret-internal-id");
  });
});

describe("toAppError", () => {
  it("returns AppError instances unchanged", () => {
    const original = new AppError("FORBIDDEN", "No access");
    expect(toAppError(original)).toBe(original);
  });

  it("wraps unknown errors as a generic internal error without leaking details", () => {
    const wrapped = toAppError(new Error("connection string: postgres://user:pass@host"));
    expect(wrapped.code).toBe("INTERNAL_ERROR");
    expect(wrapped.publicMessage).not.toContain("postgres");
  });
});
