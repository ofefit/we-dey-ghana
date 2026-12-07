"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { createSupabaseBrowserClient } from "@/shared/supabase/browser";
import { fieldErrorsFrom } from "@/shared/validation/field-errors";
import { newPasswordSchema } from "../schemas";

type Status = "checking" | "ready" | "expired";

/**
 * Sets a new password after a reset link. The browser client reads the recovery
 * token from the address when the page loads, so a session exists only for a valid link.
 */
export function ResetPasswordForm() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("checking");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    const supabase = createSupabaseBrowserClient();
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (active) setStatus(session ? "ready" : "expired");
    });
    return () => {
      active = false;
    };
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    const formData = new FormData(event.currentTarget);
    const parsed = newPasswordSchema.safeParse({
      password: String(formData.get("password") ?? ""),
      confirm: String(formData.get("confirm") ?? ""),
    });
    if (!parsed.success) {
      setFieldErrors(fieldErrorsFrom(parsed.error));
      return;
    }

    setPending(true);
    const supabase = createSupabaseBrowserClient();
    const { error: updateError } = await supabase.auth.updateUser({ password: parsed.data.password });
    setPending(false);

    if (updateError) {
      // Never log the message or the password. Only the user-facing text is shown.
      setError("We could not change your password. Request a new reset link and try again.");
      return;
    }

    router.push("/dashboard");
  }

  if (status === "checking") {
    return <p>Checking your reset link...</p>;
  }

  if (status === "expired") {
    return (
      <p role="alert">
        This reset link has expired or has already been used.{" "}
        <Link href="/forgot-password">Request a new link</Link>.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div>
        <label htmlFor="password">New password (at least 12 characters)</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          aria-invalid={fieldErrors.password ? true : undefined}
          disabled={pending}
        />
        {fieldErrors.password ? <p role="alert">{fieldErrors.password}</p> : null}
      </div>

      <div>
        <label htmlFor="confirm">Type the new password again</label>
        <input
          id="confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          aria-invalid={fieldErrors.confirm ? true : undefined}
          disabled={pending}
        />
        {fieldErrors.confirm ? <p role="alert">{fieldErrors.confirm}</p> : null}
      </div>

      <button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Save new password"}
      </button>

      {error ? <p role="alert">{error}</p> : null}
    </form>
  );
}
