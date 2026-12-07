import Link from "next/link";
import { LoginForm } from "@/modules/identity/components/LoginForm";

export const metadata = {
  title: "Sign in | We Dey Ghana",
};

const CALLBACK_MESSAGES: Record<string, string> = {
  verification:
    "This confirmation link has already been used or has expired. If you have already confirmed your email, sign in below. Otherwise, create your account again to get a new link.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const callbackMessage = error ? CALLBACK_MESSAGES[error] : undefined;

  return (
    <main>
      <h1>Sign in</h1>
      {callbackMessage ? <p role="alert">{callbackMessage}</p> : null}
      <LoginForm />
      <p>
        <Link href="/forgot-password">Forgot your password?</Link>
      </p>
      <p>
        New here? <Link href="/signup">Create an account</Link>
      </p>
    </main>
  );
}
