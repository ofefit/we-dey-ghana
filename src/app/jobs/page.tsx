import Link from "next/link";
import { redirect } from "next/navigation";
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

type JobRow = {
  id: string;
  title: string;
  status: string;
  client_organizations: { name: string } | null;
};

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
        .select("id, title, status, client_organizations(name)")
        .eq("client_org_id", org.id)
        .order("updated_at", { ascending: false });
      rows = (data ?? []) as unknown as JobRow[];
    }
  } else {
    const { data } = await supabase
      .from("job_posts")
      .select("id, title, status, client_organizations(name)")
      .eq("status", "open")
      .order("updated_at", { ascending: false });
    rows = (data ?? []) as unknown as JobRow[];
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
          {rows.map((job) => (
            <li key={job.id}>
              <Link href={`/jobs/${job.id}`}>{job.title}</Link>
              {" · "}
              {job.client_organizations?.name ?? "Employer"}
              {isEmployer ? ` · ${STATUS_LABELS[job.status] ?? job.status}` : null}
            </li>
          ))}
        </ul>
      )}

      <p>
        <Link href="/dashboard">Back to dashboard</Link>
      </p>
    </main>
  );
}
