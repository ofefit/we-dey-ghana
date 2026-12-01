"use client";

import { useActionState } from "react";
import { submitJobPostAction, type JobFormState } from "../actions";

/** Sends a draft role to the admin review queue. */
export function SubmitJobForm({ jobId }: { jobId: string }) {
  const [state, formAction, pending] = useActionState<JobFormState, FormData>(
    submitJobPostAction,
    undefined,
  );

  return (
    <form action={formAction}>
      <input type="hidden" name="jobId" value={jobId} />
      <button type="submit" disabled={pending}>
        {pending ? "Submitting..." : "Submit for review"}
      </button>
      {state?.error ? <p role="alert">{state.error}</p> : null}
      {state?.message ? <p role="status">{state.message}</p> : null}
    </form>
  );
}
