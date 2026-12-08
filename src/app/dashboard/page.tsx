import Link from "next/link";
import { redirect } from "next/navigation";
import { signOutAction } from "@/modules/identity/actions";
import { createSupabaseServerClient } from "@/shared/supabase/server";

export const metadata = {
  title: "Dashboard | We Dey Ghana",
};

// Depends on the signed-in user, so it must render per request, never at build time.
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <main>
      <h1>Welcome{profile?.full_name ? `, ${profile.full_name}` : ""}</h1>
      <p>
        {profile
          ? `Signed in as ${profile.role}.`
          : "Your profile is being set up. Refresh this page in a moment."}
      </p>
      {profile?.role === "talent" ? (
        <>
          <p>
            <Link href="/profile">Edit your talent profile and resume</Link>
          </p>
          <p>
            <Link href="/jobs">Browse open roles</Link>
          </p>
          <p>
            <Link href="/applications">Your applications</Link>
          </p>
        </>
      ) : null}
      {profile?.role === "client" ? (
        <>
          <p>
            <Link href="/organization">Set up your organisation</Link>
          </p>
          <p>
            <Link href="/jobs">Your roles</Link>
          </p>
        </>
      ) : null}
      <form action={signOutAction}>
        <button type="submit">Sign out</button>
      </form>
    </main>
  );
}
