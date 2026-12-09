import "server-only";
import { loadConfig } from "@/shared/config/env";
import { isEmailConfigured, sendEmail } from "@/shared/email/send";
import {
  applicationDecisionEmail,
  applicationReceivedEmail,
  jobReviewedEmail,
  talentReviewedEmail,
  type ApplicationDecision,
  type Email,
} from "@/shared/email/templates";
import { createSupabaseAdminClient } from "@/shared/supabase/admin";

/**
 * Notifications for workflow events. Each function looks up the recipient, sends
 * one email, and never throws, so a notification problem cannot break the action
 * that triggered it. Nothing is sent unless email is configured.
 */

type AdminClient = NonNullable<ReturnType<typeof createSupabaseAdminClient>>;

// Shapes of the rows read below. The untyped client infers arrays for linked
// records, so each result is cast through unknown and read as a single record.
type OwnedJob = { title: string; client_organizations: { owner_id: string } | null } | null;
type ApplicationRef = {
  talent_profiles: { user_id: string } | null;
  job_posts: { title: string } | null;
} | null;

function pageUrl(path: string): string {
  return `${loadConfig().APP_URL}${path}`;
}

function logFailure(event: string, detail: unknown): void {
  const kind =
    typeof detail === "object" && detail !== null && "code" in detail
      ? String((detail as { code: unknown }).code)
      : detail instanceof Error
        ? detail.name
        : "unknown";
  console.error(`[notify] ${event} failed: ${kind}`);
}

async function emailForAccount(admin: AdminClient, userId: string): Promise<string | null> {
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data.user?.email) return null;
  return data.user.email;
}

async function deliver(admin: AdminClient, userId: string, message: Email): Promise<void> {
  const address = await emailForAccount(admin, userId);
  if (address) {
    await sendEmail(address, message.subject, message.text);
  }
}

/** Tells the employer that someone applied to their role. */
export async function notifyApplicationReceived(jobId: string): Promise<void> {
  if (!isEmailConfigured()) return;
  const admin = createSupabaseAdminClient();
  if (!admin) return;
  try {
    const { data: job, error } = await admin
      .from("job_posts")
      .select("title, client_organizations(owner_id)")
      .eq("id", jobId)
      .maybeSingle();
    if (error) throw error;
    const owned = job as unknown as OwnedJob;
    const ownerId = owned?.client_organizations?.owner_id;
    if (!owned || !ownerId) return;

    await deliver(
      admin,
      ownerId,
      applicationReceivedEmail({ jobTitle: owned.title, url: pageUrl(`/jobs/${jobId}`) }),
    );
  } catch (err) {
    logFailure("application-received", err);
  }
}

/** Tells the talent what the employer decided on their application. */
export async function notifyApplicationDecision(
  applicationId: string,
  decision: ApplicationDecision,
): Promise<void> {
  if (!isEmailConfigured()) return;
  const admin = createSupabaseAdminClient();
  if (!admin) return;
  try {
    const { data: application, error } = await admin
      .from("applications")
      .select("talent_profiles(user_id), job_posts(title)")
      .eq("id", applicationId)
      .maybeSingle();
    if (error) throw error;
    const ref = application as unknown as ApplicationRef;
    const talentUserId = ref?.talent_profiles?.user_id;
    const jobTitle = ref?.job_posts?.title;
    if (!talentUserId || !jobTitle) return;

    await deliver(
      admin,
      talentUserId,
      applicationDecisionEmail({ jobTitle, decision, url: pageUrl("/applications") }),
    );
  } catch (err) {
    logFailure("application-decision", err);
  }
}

/** Tells the employer whether their role was approved or sent back. */
export async function notifyJobReviewed(jobId: string, decision: "approve" | "reject"): Promise<void> {
  if (!isEmailConfigured()) return;
  const admin = createSupabaseAdminClient();
  if (!admin) return;
  try {
    const { data: job, error } = await admin
      .from("job_posts")
      .select("title, client_organizations(owner_id)")
      .eq("id", jobId)
      .maybeSingle();
    if (error) throw error;
    const owned = job as unknown as OwnedJob;
    const ownerId = owned?.client_organizations?.owner_id;
    if (!owned || !ownerId) return;

    await deliver(
      admin,
      ownerId,
      jobReviewedEmail({ jobTitle: owned.title, decision, url: pageUrl(`/jobs/${jobId}`) }),
    );
  } catch (err) {
    logFailure("job-reviewed", err);
  }
}

/** Tells the talent whether their profile was approved. */
export async function notifyTalentReviewed(talentId: string, decision: "approve" | "reject"): Promise<void> {
  if (!isEmailConfigured()) return;
  const admin = createSupabaseAdminClient();
  if (!admin) return;
  try {
    const { data: talent, error } = await admin
      .from("talent_profiles")
      .select("user_id")
      .eq("id", talentId)
      .maybeSingle();
    if (error) throw error;
    if (!talent?.user_id) return;

    await deliver(
      admin,
      talent.user_id,
      talentReviewedEmail({ decision, url: pageUrl(decision === "approve" ? "/jobs" : "/profile") }),
    );
  } catch (err) {
    logFailure("talent-reviewed", err);
  }
}
