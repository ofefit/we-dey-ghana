import Link from "next/link";
import { redirect } from "next/navigation";
import { OrganizationForm } from "@/modules/clients/components/OrganizationForm";
import { createSupabaseServerClient } from "@/shared/supabase/server";

export const metadata = {
  title: "Your organisation | We Dey Ghana",
};

// Depends on the signed-in user, so it must render per request.
export const dynamic = "force-dynamic";

export default async function OrganizationPage() {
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
    return (
      <main>
        <h1>Your organisation</h1>
        <p>Organisation details are for employer accounts.</p>
        <p>
          <Link href="/dashboard">Back to dashboard</Link>
        </p>
      </main>
    );
  }

  const { data: organization } = await supabase
    .from("client_organizations")
    .select("name, country")
    .eq("owner_id", user.id)
    .maybeSingle();

  return (
    <main>
      <h1>Your organisation</h1>
      <p>
        {organization
          ? "Check your organisation's details and save any changes."
          : "Add your organisation to start posting roles."}
      </p>

      <OrganizationForm organization={organization} />

      <p>
        <Link href="/dashboard">Back to dashboard</Link>
      </p>
    </main>
  );
}
