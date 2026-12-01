"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/shared/supabase/server";
import { fieldErrorsFrom } from "@/shared/validation/field-errors";
import { reviewDecisionSchema } from "./schemas";

export type ReviewFormState = { error?: string; message?: string } | undefined;

const REVIEW_FAILED = "We could not save that decision. Please try again.";
const NO_PERMISSION = "You do not have permission to review profiles.";
const NOT_PENDING = "This profile is no longer waiting for review.";

/** Logs the error code or type only. Never logs names, notes, or profile content. */
function logFailure(detail: unknown): void {
  let kind = "unknown";
  if (typeof detail === "object" && detail !== null && "code" in detail) {
    kind = String((detail as { code: unknown }).code);
  } else if (detail instanceof Error) {
    kind = detail.name;
  }
  console.error(`[admin] review-talent-profile failed: ${kind}`);
}

/**
 * Approves or rejects a talent profile that is waiting for review.
 * The database function checks that the caller is an admin, so this action
 * is safe even if the page guard is bypassed.
 */
export async function reviewTalentProfileAction(
  _previous: ReviewFormState,
  formData: FormData,
): Promise<ReviewFormState> {
  const parsed = reviewDecisionSchema.safeParse({
    talentId: String(formData.get("talentId") ?? ""),
    decision: String(formData.get("decision") ?? ""),
    reason: String(formData.get("reason") ?? ""),
  });
  if (!parsed.success) {
    const firstMessage = Object.values(fieldErrorsFrom(parsed.error))[0];
    return { error: firstMessage ?? "Please check the decision and try again." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("review_talent_profile", {
      p_talent_id: parsed.data.talentId,
      p_decision: parsed.data.decision,
      p_reason: parsed.data.reason,
    });

    if (error) {
      logFailure(error);
      return { error: error.code === "42501" ? NO_PERMISSION : REVIEW_FAILED };
    }
    if (data === "not_pending") {
      revalidatePath("/admin");
      return { error: NOT_PENDING };
    }

    revalidatePath("/admin");
    return { message: data === "approved" ? "Profile approved." : "Profile rejected." };
  } catch (err) {
    logFailure(err);
    return { error: REVIEW_FAILED };
  }
}
