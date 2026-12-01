import Link from "next/link";
import { SignUpForm } from "@/modules/identity/components/SignUpForm";

export const metadata = {
  title: "Create account | We Dey Ghana",
};

export default function SignUpPage() {
  return (
    <main>
      <h1>Create your account</h1>
      <SignUpForm />
      <p>
        Already have an account? <Link href="/login">Sign in</Link>
      </p>
    </main>
  );
}
