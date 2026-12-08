"use client";

import { useActionState } from "react";
import { decideApplicationAction, type ApplicationFormState } from "../actions";
import { EMPLOYER_DECISION_LABELS, EMPLOYER_DECISIONS } from "../labels";

/** Employer buttons for one applicant. Each button sends its own decision. */
export function DecisionForm({
  applicationId,
  jobId,
  currentStatus,
}: {
  applicationId: string;
  jobId: string;
  currentStatus: string;
}) {
  const [state, formAction, pending] = useActionState<ApplicationFormState, FormData>(
    decideApplicationAction,
    undefined,
  );

  return (
    <form action={formAction}>
      <input type="hidden" name="applicationId" value={applicationId} />
      <input type="hidden" name="jobId" value={jobId} />
      <div className="button-row">
        {EMPLOYER_DECISIONS.filter((decision) => decision !== currentStatus).map((decision) => (
          <button key={decision} type="submit" name="decision" value={decision} disabled={pending}>
            {EMPLOYER_DECISION_LABELS[decision]}
          </button>
        ))}
      </div>
      {state?.error ? <p role="alert">{state.error}</p> : null}
      {state?.message ? <p role="status">{state.message}</p> : null}
    </form>
  );
}
