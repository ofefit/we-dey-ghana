import Link from "next/link";
import { redirect } from "next/navigation";
import { formatJobLocation, formatPayRange, formatWorkTypes } from "@/modules/jobs/labels";
import { createSupabaseServerClient } from "@/shared/supabase/server";

export const metadata = {
  title: "Roles | We Dey Ghana",
};

// Depends on the signed-in user, so it must render per request.
export const dynamic = "force-dynamic";

const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  pending_review: "In review",
  open: "Open",
  closed: "Closed",
  removed: "Removed",
};

const JOB_LIST_COLUMNS =
  "id, title, status, location_type, region, city, work_types, pay_min_hourly, pay_max_hourly, pay_currency, client_organizations(name)";

type JobRow = {
  id: string;
  title: string;
  status: string;
  location_type: "region" | "remote";
  region: string | null;
  city: string | null;
  work_types: string[];
  pay_min_hourly: number | null;
  pay_max_hourly: number | null;
  pay_currency: string | null;
  client_organizations: { name: string } | null;
};

type ApplicantCount = { total: number; awaiting: number };

/** "2 new applicants", "3 applicants", or "No applicants yet". "New" means not yet decided. */
function applicantSummary(counts: ApplicantCount | undefined): string {
  if (!counts || counts.total === 0) return "No applicants yet";
  if (counts.awaiting > 0) {
    return `${counts.awaiting} new applicant${counts.awaiting === 1 ? "" : "s"}`;
  }
  return `${counts.total} applicant${counts.total === 1 ? "" : "s"}`;
}

export default async function JobsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const { data: account } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  const isEmployer = account?.role === "client";

  // Employers see their own roles at every stage. Everyone else sees open roles only.
  let rows: JobRow[] = [];
  let hasOrganisation = true;
  if (isEmployer) {
    const { data: org } = await supabase
      .from("client_organizations")
      .select("id")
      .eq("owner_id", user.id)
      .maybeSingle();
    hasOrganisation = Boolean(org);
    if (org) {
      const { data } = await supabase
        .from("job_posts")
        .select(JOB_LIST_COLUMNS)
        .eq("client_org_id", org.id)
        .order("updated_at", { ascending: false });
      rows = (data ?? []) as unknown as JobRow[];
    }
  } else {
    const { data } = await supabase
      .from("job_posts")
      .select(JOB_LIST_COLUMNS)
      .eq("status", "open")
      .order("updated_at", { ascending: false });
    rows = (data ?? []) as unknown as JobRow[];
  }

  // Employers see applicant counts on the list, so they can spot new applicants without opening each role.
  // Row-level security limits this to applications on the employer's own roles.
  const applicantCounts = new Map<string, ApplicantCount>();
  if (isEmployer && rows.length > 0) {
    const { data: applications } = await supabase
      .from("applications")
      .select("job_post_id, status")
      .in(
        "job_post_id",
        rows.map((job) => job.id),
      );
    for (const application of applications ?? []) {
      if (application.status === "withdrawn") continue;
      const counts = applicantCounts.get(application.job_post_id) ?? { total: 0, awaiting: 0 };
      counts.total += 1;
      if (application.status === "applied") counts.awaiting += 1;
      applicantCounts.set(application.job_post_id, counts);
    }
  }

  return (
    <main>
      <h1>{isEmployer ? "Your roles" : "Open roles"}</h1>

      {isEmployer && !hasOrganisation ? (
        <p>
          Set up your organisation before posting a role.{" "}
          <Link href="/organization">Set up your organisation</Link>
        </p>
      ) : null}

      {isEmployer && hasOrganisation ? (
        <p>
          <Link href="/jobs/new">Post a new role</Link>
        </p>
      ) : null}

      {rows.length === 0 ? (
        <p>{isEmployer ? "You have not posted any roles yet." : "No open roles right now."}</p>
      ) : (
        <ul>
          {rows.map((job) => {
            const pay = formatPayRange(job.pay_min_hourly, job.pay_max_hourly, job.pay_currency);
            return (
              <li key={job.id}>
                <Link href={`/jobs/${job.id}`}>{job.title}</Link>
                {" · "}
                {job.client_organizations?.name ?? "Employer"}
                {" · "}
                {formatJobLocation(job)}
                {" · "}
                {formatWorkTypes(job.work_types)}
                {pay ? ` · ${pay}` : null}
                {isEmployer ? ` · ${STATUS_LABELS[job.status] ?? job.status}` : null}
                {isEmployer ? (
                  <>
                    {" · "}
                    <strong>{applicantSummary(applicantCounts.get(job.id))}</strong>
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <p>
        <Link href="/dashboard">Back to dashboard</Link>
      </p>
    </main>
  );
}
