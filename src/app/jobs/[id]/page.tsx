import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { EDUCATION_LABELS, type EducationLevel, formatJobLocation, formatPayRange, formatWorkTypes } from "@/modules/jobs/labels";
import { JobPostForm } from "@/modules/jobs/components/JobPostForm";
import { SubmitJobForm } from "@/modules/jobs/components/SubmitJobForm";
import { ApplyForm } from "@/modules/applications/components/ApplyForm";
import { DecisionForm } from "@/modules/applications/components/DecisionForm";
import { WithdrawForm } from "@/modules/applications/components/WithdrawForm";
import { APPLICATION_STATUS_LABELS } from "@/modules/applications/labels";
import { createSupabaseServerClient } from "@/shared/supabase/server";

const AVAILABILITY_TEXT: Record<string, string> = {
  full_time: "Full time",
  part_time: "Part time",
  contract: "Contract",
};

type ApplicantRow = {
  id: string;
  status: string;
  created_at: string;
  talent_profiles: {
    headline: string | null;
    availability: string | null;
    hourly_rate_usd: number | null;
    talent_skills: { skills: { name: string } | null }[];
    profiles: { full_name: string } | null;
    resumes: { storage_path: string; uploaded_at: string }[];
  } | null;
};

// Name and resume are shared only after an employer shortlists or hires the applicant.
const REVEAL_STATUSES = ["shortlisted", "hired"];
const RESUME_LINK_SECONDS = 300;

export const metadata = {
  title: "Role | We Dey Ghana",
};

// Depends on the signed-in user, so it must render per request.
export const dynamic = "force-dynamic";

const STATUS_TEXT: Record<string, string> = {
  draft: "Draft. Only you can see this role until you submit it for review.",
  pending_review: "Submitted. Our team is reviewing this role.",
  open: "Open. Talent can see this role.",
  closed: "Closed to new applications.",
  removed: "This role has been removed.",
};

const JOB_COLUMNS =
  "id, title, description, status, client_org_id, location_type, region, city, pay_min_hourly, pay_max_hourly, pay_currency, work_types, min_education, client_organizations(name)";

type JobDetail = {
  id: string;
  title: string;
  description: string;
  status: string;
  client_org_id: string;
  location_type: "region" | "remote";
  region: string | null;
  city: string | null;
  pay_min_hourly: number | null;
  pay_max_hourly: number | null;
  pay_currency: string | null;
  work_types: string[];
  min_education: EducationLevel | null;
  client_organizations: { name: string } | null;
};

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) {
    notFound();
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  // Row-level security decides what this user may see. Missing rows and hidden
  // rows both come back as null, so the page does not reveal which exist.
  const { data } = await supabase
    .from("job_posts")
    .select(JOB_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (!data) {
    notFound();
  }
  const job = data as unknown as JobDetail;

  // Only the employer who owns the role can edit or submit it.
  const { data: ownOrg } = await supabase
    .from("client_organizations")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();
  const isOwner = ownOrg?.id === job.client_org_id;
  const isEditable = isOwner && (job.status === "draft" || job.status === "pending_review");
  const payRange = formatPayRange(job.pay_min_hourly, job.pay_max_hourly, job.pay_currency);

  // Employers see the applicants on their own roles. Talent see their own application.
  // Row-level security limits each query to what the viewer may read.
  let applicants: ApplicantRow[] = [];
  let talentStatus: string | null = null;
  let talentApplication: { id: string; status: string } | null = null;
  const resumeLinks: Record<string, string> = {};
  if (isOwner) {
    const { data: rows } = await supabase
      .from("applications")
      .select(
        "id, status, created_at, talent_profiles(headline, availability, hourly_rate_usd, talent_skills(skills(name)), profiles!user_id(full_name), resumes(storage_path, uploaded_at))",
      )
      .eq("job_post_id", job.id)
      .order("created_at", { ascending: true });
    applicants = (rows ?? []) as unknown as ApplicantRow[];

    // Links to the resume file are created only for applicants the employer may see in full.
    await Promise.all(
      applicants
        .filter((applicant) => REVEAL_STATUSES.includes(applicant.status))
        .map(async (applicant) => {
          const latest = [...(applicant.talent_profiles?.resumes ?? [])].sort((a, b) =>
            b.uploaded_at.localeCompare(a.uploaded_at),
          )[0];
          if (!latest) return;
          const { data: signed } = await supabase.storage
            .from("resumes")
            .createSignedUrl(latest.storage_path, RESUME_LINK_SECONDS);
          if (signed) resumeLinks[applicant.id] = signed.signedUrl;
        }),
    );
  } else if (!ownOrg) {
    const { data: talent } = await supabase
      .from("talent_profiles")
      .select("id, status")
      .eq("user_id", user.id)
      .maybeSingle();
    if (talent) {
      talentStatus = talent.status;
      const { data: application } = await supabase
        .from("applications")
        .select("id, status")
        .eq("job_post_id", job.id)
        .eq("talent_id", talent.id)
        .maybeSingle();
      talentApplication = application;
    }
  }

  return (
    <main>
      <h1>{job.title}</h1>
      <p>{job.client_organizations?.name ?? "Employer"}</p>
      <p>{STATUS_TEXT[job.status] ?? "Status unavailable."}</p>

      <dl>
        <dt>Location</dt>
        <dd>{formatJobLocation(job)}</dd>
        <dt>Pay</dt>
        <dd>{payRange ?? "Not stated"}</dd>
        <dt>Type of work</dt>
        <dd>{formatWorkTypes(job.work_types)}</dd>
        <dt>Minimum education</dt>
        <dd>{job.min_education ? EDUCATION_LABELS[job.min_education] : "Not required"}</dd>
      </dl>

      <h2>About the role</h2>
      <p style={{ whiteSpace: "pre-wrap" }}>{job.description}</p>

      {isEditable ? (
        <>
          <h2>Edit this role</h2>
          <JobPostForm
            job={{
              id: job.id,
              title: job.title,
              description: job.description,
              location_type: job.location_type,
              region: job.region,
              city: job.city,
              pay_min_hourly: job.pay_min_hourly,
              pay_max_hourly: job.pay_max_hourly,
              pay_currency: job.pay_currency,
              work_types: job.work_types,
              min_education: job.min_education,
            }}
          />
          {job.status === "draft" ? (
            <>
              <h2>Ready?</h2>
              <SubmitJobForm jobId={job.id} />
            </>
          ) : null}
        </>
      ) : null}

      {!isOwner && !ownOrg && job.status === "open" ? (
        <>
          <h2>Apply</h2>
          {talentApplication ? (
            <>
              <p>Your application: {APPLICATION_STATUS_LABELS[talentApplication.status] ?? talentApplication.status}</p>
              {talentApplication.status === "applied" || talentApplication.status === "shortlisted" ? (
                <WithdrawForm applicationId={talentApplication.id} jobId={job.id} />
              ) : null}
            </>
          ) : talentStatus === "approved" ? (
            <ApplyForm jobId={job.id} />
          ) : talentStatus ? (
            <p>
              Your talent profile must be approved before you can apply. <Link href="/profile">View your profile</Link>
            </p>
          ) : (
            <p>
              Set up your talent profile to apply. <Link href="/profile">Set up your profile</Link>
            </p>
          )}
        </>
      ) : null}

      {isOwner ? (
        <>
          <h2>Applicants ({applicants.length})</h2>
          {applicants.length === 0 ? <p>No applications yet.</p> : null}
          <ul>
            {applicants.map((applicant) => {
              const profile = applicant.talent_profiles;
              const skills = (profile?.talent_skills ?? [])
                .map((link) => link.skills?.name)
                .filter((name): name is string => Boolean(name));
              const canDecide = applicant.status === "applied" || applicant.status === "shortlisted";
              return (
                <li key={applicant.id}>
                  <h3>
                    {REVEAL_STATUSES.includes(applicant.status) && profile?.profiles?.full_name
                      ? profile.profiles.full_name
                      : (profile?.headline ?? "Talent")}
                  </h3>
                  <dl>
                    <dt>Status</dt>
                    <dd>{APPLICATION_STATUS_LABELS[applicant.status] ?? applicant.status}</dd>
                    <dt>Availability</dt>
                    <dd>{AVAILABILITY_TEXT[profile?.availability ?? ""] ?? "Not stated"}</dd>
                    <dt>Hourly rate (USD)</dt>
                    <dd>{profile?.hourly_rate_usd ?? "Not stated"}</dd>
                    <dt>Skills</dt>
                    <dd>{skills.length > 0 ? skills.join(", ") : "None selected"}</dd>
                  </dl>
                  {REVEAL_STATUSES.includes(applicant.status) ? (
                    <dl>
                      <dt>Name</dt>
                      <dd>{profile?.profiles?.full_name || "Not provided"}</dd>
                      <dt>Resume</dt>
                      <dd>
                        {resumeLinks[applicant.id] ? (
                          <a href={resumeLinks[applicant.id]} target="_blank" rel="noopener noreferrer">
                            Open resume (link expires in 5 minutes)
                          </a>
                        ) : (
                          "No resume uploaded"
                        )}
                      </dd>
                    </dl>
                  ) : (
                    <p>Name and resume are shared once you shortlist this applicant.</p>
                  )}
                  {canDecide ? (
                    <DecisionForm applicationId={applicant.id} jobId={job.id} currentStatus={applicant.status} />
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      ) : null}

      <p>
        <Link href="/jobs">Back to roles</Link>
      </p>
    </main>
  );
}
