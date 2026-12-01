"use client";

import { useActionState } from "react";
import { saveJobPostAction, type JobFormState } from "../actions";
import { MAX_JOB_DESCRIPTION_LENGTH, MAX_JOB_TITLE_LENGTH } from "../schemas";

type JobValues = { id: string; title: string; description: string };

/** Creates a new role when no values are given, or edits an existing draft. */
export function JobPostForm({ job }: { job?: JobValues }) {
  const [state, formAction, pending] = useActionState<JobFormState, FormData>(
    saveJobPostAction,
    undefined,
  );

  return (
    <form action={formAction} noValidate>
      {job ? <input type="hidden" name="jobId" value={job.id} /> : null}

      <div>
        <label htmlFor="title">Job title</label>
        <input
          id="title"
          name="title"
          type="text"
          maxLength={MAX_JOB_TITLE_LENGTH}
          defaultValue={job?.title ?? ""}
          aria-invalid={state?.fieldErrors?.title ? true : undefined}
          aria-describedby={state?.fieldErrors?.title ? "title-error" : undefined}
          disabled={pending}
        />
        {state?.fieldErrors?.title ? (
          <p id="title-error" role="alert">
            {state.fieldErrors.title}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="description">Describe the role</label>
        <textarea
          id="description"
          name="description"
          maxLength={MAX_JOB_DESCRIPTION_LENGTH}
          defaultValue={job?.description ?? ""}
          aria-invalid={state?.fieldErrors?.description ? true : undefined}
          aria-describedby={state?.fieldErrors?.description ? "description-error" : undefined}
          disabled={pending}
        />
        {state?.fieldErrors?.description ? (
          <p id="description-error" role="alert">
            {state.fieldErrors.description}
          </p>
        ) : null}
      </div>

      <button type="submit" disabled={pending}>
        {pending ? "Saving..." : job ? "Save changes" : "Save as draft"}
      </button>

      {state?.error ? <p role="alert">{state.error}</p> : null}
    </form>
  );
}
