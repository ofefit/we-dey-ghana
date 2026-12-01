import { NextResponse } from "next/server";

/**
 * Liveness check. Returns only a status flag: no config values, versions, or internals.
 */
export function GET() {
  return NextResponse.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
