import "server-only";
import { loadConfig } from "@/shared/config/env";

const RESEND_URL = "https://api.resend.com/emails";
const TIMEOUT_MS = 10000;

export function isEmailConfigured(): boolean {
  const config = loadConfig();
  return Boolean(config.RESEND_API_KEY && config.EMAIL_FROM);
}

/**
 * Sends one plain-text email through Resend. Returns false instead of throwing,
 * so an email problem never breaks the action that triggered it.
 * Logs the status only, never the address, subject, or body.
 */
export async function sendEmail(to: string, subject: string, text: string): Promise<boolean> {
  const config = loadConfig();
  if (!config.RESEND_API_KEY || !config.EMAIL_FROM) {
    console.info("[email] not configured, message skipped");
    return false;
  }

  try {
    const response = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: config.EMAIL_FROM, to: [to], subject, text }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      console.error(`[email] send failed: HTTP ${response.status}`);
      return false;
    }
    return true;
  } catch (err) {
    const kind = err instanceof Error ? err.name : "unknown";
    console.error(`[email] send failed: ${kind}`);
    return false;
  }
}
