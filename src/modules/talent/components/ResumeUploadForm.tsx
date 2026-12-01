"use client";

import { useActionState } from "react";
import { uploadResumeAction, type ResumeFormState } from "../actions";

export function ResumeUploadForm() {
  const [state, formAction, pending] = useActionState<ResumeFormState, FormData>(
    uploadResumeAction,
    undefined,
  );

  // Remount after a successful upload so the file picker clears.
  return (
    <form key={state?.uploadedAt ?? "initial"} action={formAction}>
      <label htmlFor="resume">PDF or Word (.docx), up to 5 MB</label>
      <input
        id="resume"
        name="resume"
        type="file"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        required
      />
      <button type="submit" disabled={pending}>
        {pending ? "Uploading..." : "Upload resume"}
      </button>
      {state?.error ? <p role="alert">{state.error}</p> : null}
      {state?.message ? <p role="status">{state.message}</p> : null}
    </form>
  );
}
