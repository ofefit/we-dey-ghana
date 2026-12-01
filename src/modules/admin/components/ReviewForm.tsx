"use client";

import { useActionState } from "react";
import { reviewTalentProfileAction } from "../actions";
import { MAX_REVIEW_NOTE_LENGTH } from "../schemas";

/** Approve or reject one pending talent profile, with an optional internal note. */
export function ReviewForm({ talentId }: { talentId: string }) {
  const [state, formAction, isPending] = useActionState(reviewTalentProfileAction, undefined);
  const noteId = `note-${talentId}`;

  return (
    <form action={formAction}>
      <input type="hidden" name="talentId" value={talentId} />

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
          Reject
        </button>
      </div>

      {state?.error ? <p role="alert">{state.error}</p> : null}
      {state?.message ? <p role="status">{state.message}</p> : null}
    </form>
  );
}
