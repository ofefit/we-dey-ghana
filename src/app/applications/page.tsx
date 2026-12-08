import Link from "next/link";
import { redirect } from "next/navigation";
import { APPLICATION_STATUS_LABELS } from "@/modules/applications/labels";
import { createSupabaseServerClient } from "@/shared/supabase/server";

export const metadata = {
  title: "Your applications | We Dey Ghana",
};

// Depends on the signed-in user, so it must render per request.
export const dynamic = "force-dynamic";

type ApplicationRow = {
  id: string;
  status: string;
  created_at: string;
  job_posts: {
    id: string;
    title: string;
    status: string;
    client_organizations: { name: string } | null;
  } | null;
};

export default async function ApplicationsPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  // Row-level security limits this to the talent's own applications.
  const { data } = await supabase
    .from("applications")
    .select("id, status, created_at, job_posts(id, title, status, client_organizations(name))")
    .order("created_at", { ascending: false });
  const applications = (data ?? []) as unknown as ApplicationRow[];

  return (
    <main>
      <h1>Your applications</h1>

      {applications.length === 0 ? (
        <p>
          You have not applied for any roles yet. <Link href="/jobs">Browse open roles</Link>
        </p>
      ) : (
        <ul>
          {applications.map((application) => (
            <li key={application.id}>
              {application.job_posts ? (
                <Link href={`/jobs/${application.job_posts.id}`}>{application.job_posts.title}</Link>
              ) : (
                "A role that is no longer available"
              )}
              {application.job_posts?.client_organizations?.name
                ? ` · ${application.job_posts.client_organizations.name}`
                : null}
              {" · "}
              {APPLICATION_STATUS_LABELS[application.status] ?? application.status}
              {" · applied "}
              {new Date(application.created_at).toLocaleDateString("en-GB")}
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
