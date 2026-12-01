import { describe, expect, it } from "vitest";
import { loadConfig } from "./env";

describe("loadConfig", () => {
  it("applies safe defaults when no environment is provided", () => {
    const config = loadConfig({});
    expect(config.APP_ENV).toBe("development");
    expect(config.APP_URL).toBe("http://localhost:3000");
  });

  it("rejects an invalid APP_ENV with a clear message", () => {
    expect(() => loadConfig({ APP_ENV: "staging" })).toThrow(/APP_ENV/);
  });

  it("rejects a SESSION_SECRET that is too short", () => {
    expect(() => loadConfig({ SESSION_SECRET: "short" })).toThrow(/SESSION_SECRET/);
  });

  it("accepts a valid SESSION_SECRET of at least 32 characters", () => {
    const secret = "a".repeat(32);
    expect(loadConfig({ SESSION_SECRET: secret }).SESSION_SECRET).toBe(secret);
  });
});
