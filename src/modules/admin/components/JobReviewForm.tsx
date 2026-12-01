"use client";

import { useActionState } from "react";
import { reviewJobPostAction } from "../actions";
import { MAX_REVIEW_NOTE_LENGTH } from "../schemas";

/** Approve a submitted role (it goes open) or send it back to the employer as a draft. */
export function JobReviewForm({ jobId }: { jobId: string }) {
  const [state, formAction, isPending] = useActionState(reviewJobPostAction, undefined);
  const noteId = `job-note-${jobId}`;

  return (
    <form action={formAction}>
      <input type="hidden" name="jobId" value={jobId} />

      <label htmlFor={noteId}>Internal note (optional)</label>
      <textarea
        id={noteId}
        name="reason"
        maxLength={MAX_REVIEW_NOTE_LENGTH}
        rows={3}
        disabled={isPending}
      />

      <div className="button-row">
        <button type="submit" name="decision" value="approve" disabled={isPending}>
          Approve
        </button>
        <button type="submit" name="decision" value="reject" disabled={isPending}>
          Send back
        </button>
      </div>

      {state?.error ? <p role="alert">{state.error}</p> : null}
      {state?.message ? <p role="status">{state.message}</p> : null}
    </form>
  );
}
