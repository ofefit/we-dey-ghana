import Link from "next/link";
import { LoginForm } from "@/modules/identity/components/LoginForm";

export const metadata = {
  title: "Sign in | We Dey Ghana",
};

const CALLBACK_MESSAGES: Record<string, string> = {
  verification:
    "We could not confirm your email. The link may be invalid or expired. Try signing in, or create your account again.",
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
        New here? <Link href="/signup">Create an account</Link>
      </p>
    </main>
  );
}
