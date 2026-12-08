"use client";

import { useActionState } from "react";
import { applyToJobAction, type ApplicationFormState } from "../actions";

/** Talent applies to an open role. */
export function ApplyForm({ jobId }: { jobId: string }) {
  const [state, formAction, pending] = useActionState<ApplicationFormState, FormData>(
    applyToJobAction,
    undefined,
  );

  return (
    <form action={formAction}>
      <input type="hidden" name="jobId" value={jobId} />
      <button type="submit" disabled={pending}>
        {pending ? "Sending..." : "Apply for this role"}
      </button>
      {state?.error ? <p role="alert">{state.error}</p> : null}
      {state?.message ? <p role="status">{state.message}</p> : null}
    </form>
  );
}
