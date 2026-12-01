import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { JobPostForm } from "@/modules/jobs/components/JobPostForm";
import { createSupabaseServerClient } from "@/shared/supabase/server";

export const metadata = {
  title: "Post a role | We Dey Ghana",
};

// Depends on the signed-in user, so it must render per request.
export const dynamic = "force-dynamic";

export default async function NewJobPage() {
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
  if (account?.role !== "client") {
    notFound();
  }

  const { data: org } = await supabase
    .from("client_organizations")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!org) {
    return (
      <main>
        <h1>Post a role</h1>
        <p>
          Set up your organisation before posting a role.{" "}
          <Link href="/organization">Set up your organisation</Link>
        </p>
      </main>
    );
  }

  return (
    <main>
      <h1>Post a role</h1>
      <p>Save it as a draft, then submit it for review when you are ready.</p>
      <JobPostForm />
      <p>
        <Link href="/jobs">Back to your roles</Link>
      </p>
    </main>
  );
}
