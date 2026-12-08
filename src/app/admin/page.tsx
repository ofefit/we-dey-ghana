import { notFound, redirect } from "next/navigation";
import { JobReviewForm } from "@/modules/admin/components/JobReviewForm";
import { formatJobLocation, formatPayRange, formatWorkTypes } from "@/modules/jobs/labels";
import { ReviewForm } from "@/modules/admin/components/ReviewForm";
import { createSupabaseServerClient } from "@/shared/supabase/server";

export const metadata = {
  title: "Review talent | We Dey Ghana",
};

// Depends on the signed-in user, so it must render per request.
export const dynamic = "force-dynamic";

// How long a resume link stays valid. Links are created at render time.
const RESUME_LINK_SECONDS = 300;

type PendingJob = {
  id: string;
  title: string;
  description: string;
  location_type: "region" | "remote";
  region: string | null;
  city: string | null;
  work_types: string[];
  pay_min_hourly: number | null;
  pay_max_hourly: number | null;
  pay_currency: string | null;
  client_organizations: { name: string } | null;
};

type PendingProfile = {
  id: string;
  headline: string | null;
  bio: string | null;
  availability: string | null;
  hourly_rate_usd: number | null;
  updated_at: string;
  profiles: { full_name: string } | null;
  talent_skills: { skills: { name: string } | null }[];
  resumes: { storage_path: string; uploaded_at: string; size_bytes: number }[];
};

export default async function AdminReviewPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  // Non-admins get "not found" so the page does not reveal that it exists.
  const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (me?.role !== "admin") {
    notFound();
  }

  // Admin read access comes from row-level security. The nested selects are
  // untyped here, so the result is cast to the shape selected above.
  const { data, error } = await supabase
    .from("talent_profiles")
    .select(
      "id, headline, bio, availability, hourly_rate_usd, updated_at, profiles!user_id(full_name), talent_skills(skills(name)), resumes(storage_path, uploaded_at, size_bytes)",
    )
    .eq("status", "pending_review")
    .order("updated_at", { ascending: true });

  if (error) {
    console.error(`[admin] load-pending-profiles failed: ${error.code ?? "unknown"}`);
    throw new Error("Could not load profiles for review.");
  }

  const profiles = (data ?? []) as unknown as PendingProfile[];

  const { data: jobData, error: jobError } = await supabase
    .from("job_posts")
    .select(
      "id, title, description, location_type, region, city, work_types, pay_min_hourly, pay_max_hourly, pay_currency, client_organizations(name)",
    )
    .eq("status", "pending_review")
    .order("updated_at", { ascending: true });

  if (jobError) {
    console.error(`[admin] load-pending-jobs failed: ${jobError.code ?? "unknown"}`);
    throw new Error("Could not load roles for review.");
  }

  const jobs = (jobData ?? []) as unknown as PendingJob[];

  const withLinks = await Promise.all(
    profiles.map(async (profile) => {
      const latest = [...profile.resumes].sort((a, b) =>
        b.uploaded_at.localeCompare(a.uploaded_at),
      )[0];
      let resumeUrl: string | null = null;
      if (latest) {
        const { data: signed } = await supabase.storage
          .from("resumes")
          .createSignedUrl(latest.storage_path, RESUME_LINK_SECONDS);
        resumeUrl = signed?.signedUrl ?? null;
      }
      return { profile, latest, resumeUrl };
    }),
  );

  return (
    <main>
      <h1>Talent profiles to review</h1>
      <p>Approve a profile to make it visible to clients, or reject it with an optional internal note.</p>

      {withLinks.length === 0 ? <p>No profiles are waiting for review.</p> : null}

      {withLinks.map(({ profile, latest, resumeUrl }) => {
        const skills = profile.talent_skills
          .map((link) => link.skills?.name)
          .filter((name): name is string => Boolean(name));

        return (
          <section key={profile.id} aria-labelledby={`profile-${profile.id}`}>
            <h2 id={`profile-${profile.id}`}>{profile.profiles?.full_name || "Unnamed talent"}</h2>
            <dl>
              <dt>Headline</dt>
              <dd>{profile.headline ?? "Not provided"}</dd>
              <dt>About</dt>
              <dd>{profile.bio ?? "Not provided"}</dd>
              <dt>Availability</dt>
              <dd>{profile.availability ?? "Not provided"}</dd>
              <dt>Hourly rate (USD)</dt>
              <dd>{profile.hourly_rate_usd ?? "Not provided"}</dd>
              <dt>Skills</dt>
              <dd>{skills.length > 0 ? skills.join(", ") : "None selected"}</dd>
              <dt>Resume</dt>
              <dd>
                {latest && resumeUrl ? (
                  <a href={resumeUrl} target="_blank" rel="noopener noreferrer">
                    Open resume (link expires in 5 minutes)
                  </a>
                ) : (
                  "No resume uploaded"
                )}
              </dd>
            </dl>
            <ReviewForm talentId={profile.id} />
          </section>
        );
      })}

      <h2>Job posts to review</h2>
      <p>Approve a role to make it open to talent, or send it back to the employer as a draft.</p>

      {jobs.length === 0 ? <p>No roles are waiting for review.</p> : null}

      {jobs.map((job) => (
        <section key={job.id} aria-labelledby={`job-${job.id}`}>
          <h3 id={`job-${job.id}`}>{job.title}</h3>
          <dl>
            <dt>Employer</dt>
            <dd>{job.client_organizations?.name ?? "Unknown employer"}</dd>
            <dt>Location</dt>
            <dd>{formatJobLocation(job)}</dd>
            <dt>Pay</dt>
            <dd>
              {formatPayRange(job.pay_min_hourly, job.pay_max_hourly, job.pay_currency) ?? "Not stated"}
            </dd>
            <dt>Type of work</dt>
            <dd>{formatWorkTypes(job.work_types)}</dd>
            <dt>Description</dt>
            <dd style={{ whiteSpace: "pre-wrap" }}>{job.description}</dd>
          </dl>
          <JobReviewForm jobId={job.id} />
        </section>
      ))}
    </main>
  );
}
