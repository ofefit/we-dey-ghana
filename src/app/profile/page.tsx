import Link from "next/link";
import { redirect } from "next/navigation";
import { ResumeUploadForm } from "@/modules/talent/components/ResumeUploadForm";
import {
  SubmitProfileForm,
  TalentProfileForm,
} from "@/modules/talent/components/TalentProfileForm";
import { createSupabaseServerClient } from "@/shared/supabase/server";

export const metadata = {
  title: "Your profile | We Dey Ghana",
};

// Depends on the signed-in user, so it must render per request.
export const dynamic = "force-dynamic";

const STATUS_TEXT: Record<string, string> = {
  draft: "Draft. Fill in your profile, then submit it for review.",
  pending_review: "Submitted. Our team is reviewing your profile.",
  approved: "Approved. Your profile is visible to clients.",
  rejected: "Not approved yet. Update your profile and submit it again.",
  suspended: "Your profile is currently suspended.",
};

export default async function ProfilePage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("talent_profiles")
    .select("id, headline, bio, availability, hourly_rate_usd, status")
    .eq("user_id", user.id)
    .maybeSingle();

  const { data: skills } = await supabase.from("skills").select("id, name").order("name");

  let selectedSkillIds: number[] = [];
  let resumes: { id: string; uploaded_at: string; size_bytes: number }[] = [];
  if (profile) {
    const [{ data: links }, { data: files }] = await Promise.all([
      supabase.from("talent_skills").select("skill_id").eq("talent_id", profile.id),
      supabase
        .from("resumes")
        .select("id, uploaded_at, size_bytes")
        .eq("talent_id", profile.id)
        .order("uploaded_at", { ascending: false }),
    ]);
    selectedSkillIds = (links ?? []).map((link) => link.skill_id);
    resumes = files ?? [];
  }

  const isLocked = profile?.status === "pending_review" || profile?.status === "approved";

  return (
    <main>
      <h1>Your profile</h1>
      <p>{profile ? (STATUS_TEXT[profile.status] ?? "Status unavailable.") : "Save your profile to get started."}</p>

      <TalentProfileForm
        skills={skills ?? []}
        profile={profile}
        selectedSkillIds={selectedSkillIds}
      />

      {profile ? <SubmitProfileForm disabled={isLocked} /> : null}

      <h2>Resume</h2>
      {profile ? <ResumeUploadForm /> : <p>Save your profile before uploading a resume.</p>}

      {resumes.length > 0 ? (
        <ul>
          {resumes.map((resume) => (
            <li key={resume.id}>
              Uploaded {new Date(resume.uploaded_at).toLocaleDateString("en-GB")} (
              {Math.max(1, Math.round(resume.size_bytes / 1024))} KB)
            </li>
          ))}
        </ul>
      ) : null}

      <p>
        <Link href="/dashboard">Back to dashboard</Link>
      </p>
    </main>
  );
}
