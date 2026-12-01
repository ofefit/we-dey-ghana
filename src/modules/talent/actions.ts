"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/shared/supabase/server";
import { fieldErrorsFrom } from "@/shared/validation/field-errors";
import { talentProfileSchema } from "./schemas";
import { checkResume, RESUME_MAX_BYTES } from "./resume-validation";

export type ProfileFormState =
  | { error?: string; fieldErrors?: Record<string, string>; message?: string; savedAt?: number }
  | undefined;

export type ResumeFormState =
  | { error?: string; message?: string; uploadedAt?: number }
  | undefined;

const MAX_SKILLS = 20;
const SIGN_IN_REQUIRED = "Please sign in again to continue.";
const SAVE_FAILED = "We could not save your profile. Please try again.";
const SAVE_FIRST = "Save your profile before uploading a resume.";
const UPLOAD_FAILED = "We could not upload your resume. Please try again.";
const SUBMIT_FAILED = "We could not submit your profile. Please try again.";

/** Logs the error code or type only. Never logs profile content, names, or file contents. */
function logFailure(action: string, detail: unknown): void {
  let kind = "unknown";
  if (typeof detail === "object" && detail !== null && "code" in detail) {
    kind = String((detail as { code: unknown }).code);
  } else if (detail instanceof Error) {
    kind = detail.name;
  }
  console.error(`[talent] ${action} failed: ${kind}`);
}

function parseSkillIds(values: FormDataEntryValue[]): number[] | null {
  if (values.length > MAX_SKILLS) return null;
  const ids: number[] = [];
  for (const value of values) {
    const id = Number(value);
    if (!Number.isInteger(id) || id <= 0) return null;
    if (!ids.includes(id)) ids.push(id);
  }
  return ids;
}

export async function saveProfileAction(
  _previous: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const parsed = talentProfileSchema.safeParse({
    headline: String(formData.get("headline") ?? ""),
    bio: String(formData.get("bio") ?? ""),
    availability: String(formData.get("availability") ?? ""),
    hourlyRate: String(formData.get("hourlyRate") ?? ""),
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  const skillIds = parseSkillIds(formData.getAll("skills"));
  if (skillIds === null) {
    return { error: `Choose up to ${MAX_SKILLS} valid skills.` };
  }

  const fields = {
    headline: parsed.data.headline,
    bio: parsed.data.bio,
    availability: parsed.data.availability,
    hourly_rate_usd: parsed.data.hourlyRate,
  };

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: SIGN_IN_REQUIRED };

    const { data: existing, error: readError } = await supabase
      .from("talent_profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (readError) {
      logFailure("profile-read", readError);
      return { error: SAVE_FAILED };
    }

    let talentId: string;
    if (existing) {
      const { error } = await supabase.from("talent_profiles").update(fields).eq("id", existing.id);
      if (error) {
        logFailure("profile-update", error);
        return { error: SAVE_FAILED };
      }
      talentId = existing.id;
    } else {
      const { data: created, error } = await supabase
        .from("talent_profiles")
        .insert({ user_id: user.id, ...fields })
        .select("id")
        .single();
      if (error || !created) {
        logFailure("profile-insert", error);
        return { error: SAVE_FAILED };
      }
      talentId = created.id;
    }

    const { error: clearError } = await supabase
      .from("talent_skills")
      .delete()
      .eq("talent_id", talentId);
    if (clearError) {
      logFailure("skills-clear", clearError);
      return { error: SAVE_FAILED };
    }

    if (skillIds.length > 0) {
      const rows = skillIds.map((skill_id) => ({ talent_id: talentId, skill_id }));
      const { error: skillsError } = await supabase.from("talent_skills").insert(rows);
      if (skillsError) {
        logFailure("skills-insert", skillsError);
        return { error: SAVE_FAILED };
      }
    }
  } catch (err) {
    logFailure("profile-save", err);
    return { error: SAVE_FAILED };
  }

  revalidatePath("/profile");
  return { message: "Profile saved.", savedAt: Date.now() };
}

export async function submitProfileAction(
  _previous: ProfileFormState,
  _formData: FormData,
): Promise<ProfileFormState> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("submit_talent_profile");
    if (error) {
      logFailure("profile-submit", error);
      return { error: SUBMIT_FAILED };
    }
    revalidatePath("/profile");

    if (data === "none") return { error: "Save your profile before submitting it." };
    if (data === "approved") return { message: "Your profile is already approved." };
    if (data === "suspended") return { error: "Your profile is currently suspended." };
    return { message: "Submitted. Our team reviews profiles before they go live." };
  } catch (err) {
    logFailure("profile-submit", err);
    return { error: SUBMIT_FAILED };
  }
}

export async function uploadResumeAction(
  _previous: ResumeFormState,
  formData: FormData,
): Promise<ResumeFormState> {
  const file = formData.get("resume");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a PDF or Word file to upload." };
  }
  if (file.size > RESUME_MAX_BYTES) {
    return { error: "Resume must be 5 MB or smaller." };
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const check = checkResume(file.size, bytes);
    if (!check.ok) return { error: check.message };

    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: SIGN_IN_REQUIRED };

    const { data: profile, error: readError } = await supabase
      .from("talent_profiles")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (readError) {
      logFailure("resume-profile-read", readError);
      return { error: UPLOAD_FAILED };
    }
    if (!profile) return { error: SAVE_FIRST };

    // Files live in the user's own folder, which the storage policy enforces.
    const path = `${user.id}/${randomUUID()}.${check.extension}`;
    const { error: uploadError } = await supabase.storage
      .from("resumes")
      .upload(path, bytes, { contentType: check.mimeType, upsert: false });
    if (uploadError) {
      logFailure("resume-upload", uploadError);
      return { error: UPLOAD_FAILED };
    }

    const { error: rowError } = await supabase.from("resumes").insert({
      talent_id: profile.id,
      storage_path: path,
      mime_type: check.mimeType,
      size_bytes: file.size,
    });
    if (rowError) {
      logFailure("resume-record", rowError);
      // Remove the stored file so no orphan remains without a database record.
      await supabase.storage.from("resumes").remove([path]);
      return { error: UPLOAD_FAILED };
    }
  } catch (err) {
    logFailure("resume-upload-unexpected", err);
    return { error: UPLOAD_FAILED };
  }

  revalidatePath("/profile");
  return { message: "Resume uploaded.", uploadedAt: Date.now() };
}
