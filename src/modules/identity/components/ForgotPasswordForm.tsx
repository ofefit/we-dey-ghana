"use client";

import { useState, type FormEvent } from "react";
import { createSupabaseBrowserClient } from "@/shared/supabase/browser";
import { fieldErrorsFrom } from "@/shared/validation/field-errors";
import { forgotPasswordSchema } from "../schemas";

const SENT_MESSAGE =
  "If an account exists for that email, we have sent a link to reset the password. Check your inbox and spam folder.";
const SEND_FAILED = "We could not send the email right now. Wait a few minutes and try again.";

/**
 * Asks Supabase to email a reset link. The message is the same whether or not
 * the address has an account, so the form cannot be used to find accounts.
 */
export function ForgotPasswordForm() {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setError(null);
    setFieldError(null);

    const formData = new FormData(event.currentTarget);
    const parsed = forgotPasswordSchema.safeParse({ email: String(formData.get("email") ?? "") });
    if (!parsed.success) {
      setFieldError(fieldErrorsFrom(parsed.error).email ?? "Enter a valid email address.");
      return;
    }

    setPending(true);
    const supabase = createSupabaseBrowserClient();
    const { error: sendError } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setPending(false);

    if (sendError) {
      setError(SEND_FAILED);
      return;
    }
    setMessage(SENT_MESSAGE);
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div>
        <label htmlFor="email">Email address</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          aria-invalid={fieldError ? true : undefined}
          disabled={pending}
        />
        {fieldError ? <p role="alert">{fieldError}</p> : null}
      </div>

      <button type="submit" disabled={pending}>
        {pending ? "Sending..." : "Send reset link"}
      </button>

      {error ? <p role="alert">{error}</p> : null}
      {message ? <p role="status">{message}</p> : null}
    </form>
  );
}
