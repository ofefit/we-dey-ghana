import Link from "next/link";
import { ForgotPasswordForm } from "@/modules/identity/components/ForgotPasswordForm";

export const metadata = {
  title: "Reset your password | We Dey Ghana",
};

export default function ForgotPasswordPage() {
  return (
    <main>
      <h1>Reset your password</h1>
      <p>Enter the email address you signed up with, and we will send you a link to choose a new password.</p>
      <ForgotPasswordForm />
      <p>
        <Link href="/login">Back to sign in</Link>
      </p>
    </main>
  );
}
