"use client";

import { useActionState } from "react";
import { withdrawApplicationAction, type ApplicationFormState } from "../actions";

/** Talent withdraws their own application. */
export function WithdrawForm({ applicationId, jobId }: { applicationId: string; jobId: string }) {
  const [state, formAction, pending] = useActionState<ApplicationFormState, FormData>(
    withdrawApplicationAction,
    undefined,
  );

  return (
    <form action={formAction}>
      <input type="hidden" name="applicationId" value={applicationId} />
      <input type="hidden" name="jobId" value={jobId} />
      <button type="submit" disabled={pending}>
        {pending ? "Withdrawing..." : "Withdraw application"}
      </button>
      {state?.error ? <p role="alert">{state.error}</p> : null}
      {state?.message ? <p role="status">{state.message}</p> : null}
    </form>
  );
}
