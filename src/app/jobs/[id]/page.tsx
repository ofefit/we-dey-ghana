import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { JobPostForm } from "@/modules/jobs/components/JobPostForm";
import { SubmitJobForm } from "@/modules/jobs/components/SubmitJobForm";
import { createSupabaseServerClient } from "@/shared/supabase/server";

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

type JobDetail = {
  id: string;
  title: string;
  description: string;
  status: string;
  client_org_id: string;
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
    .select("id, title, description, status, client_org_id, client_organizations(name)")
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

  return (
    <main>
      <h1>{job.title}</h1>
      <p>{job.client_organizations?.name ?? "Employer"}</p>
      <p>{STATUS_TEXT[job.status] ?? "Status unavailable."}</p>

      <h2>About the role</h2>
      <p style={{ whiteSpace: "pre-wrap" }}>{job.description}</p>

      {isEditable ? (
        <>
          <h2>Edit this role</h2>
          <JobPostForm job={{ id: job.id, title: job.title, description: job.description }} />
          {job.status === "draft" ? (
            <>
              <h2>Ready?</h2>
              <SubmitJobForm jobId={job.id} />
            </>
          ) : null}
        </>
      ) : null}

      <p>
        <Link href="/jobs">Back to roles</Link>
      </p>
    </main>
  );
}
