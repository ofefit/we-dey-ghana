import { describe, expect, it } from "vitest";
import { loadConfig } from "./env";

describe("loadConfig", () => {
  it("applies safe defaults when no environment is provided", () => {
    const config = loadConfig({});
    expect(config.APP_ENV).toBe("development");
    expect(config.APP_URL).toBe("http://localhost:3100");
  });

  it("rejects an invalid APP_ENV with a clear message", () => {
    expect(() => loadConfig({ APP_ENV: "staging" })).toThrow(/APP_ENV/);
  });

  it("rejects a SESSION_SECRET that is too short", () => {
    expect(() => loadConfig({ SESSION_SECRET: "short" })).toThrow(/SESSION_SECRET/);
  });

  it("treats blank .env lines as unset instead of failing", () => {
    expect(() =>
      loadConfig({
        APP_URL: "http://localhost:3100",
        SESSION_SECRET: "",
        RESEND_API_KEY: "",
        EMAIL_FROM: "",
        DATABASE_URL: "",
      }),
    ).not.toThrow();
  });

  it("accepts a valid SESSION_SECRET of at least 32 characters", () => {
    const secret = "a".repeat(32);
    expect(loadConfig({ SESSION_SECRET: secret }).SESSION_SECRET).toBe(secret);
  });
});
