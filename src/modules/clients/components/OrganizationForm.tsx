"use client";

import { useActionState } from "react";
import { saveOrganizationAction, type OrganizationFormState } from "../actions";
import { MAX_COUNTRY_LENGTH, MAX_ORGANIZATION_NAME_LENGTH } from "../schemas";

type OrganizationValues = { name: string; country: string | null } | null;

/** Create or edit the employer's organisation. */
export function OrganizationForm({ organization }: { organization: OrganizationValues }) {
  const [state, formAction, pending] = useActionState<OrganizationFormState, FormData>(
    saveOrganizationAction,
    undefined,
  );

  // Remount after a successful save so the fields show the saved values.
  return (
    <form key={state?.savedAt ?? "initial"} action={formAction} noValidate>
      <div>
        <label htmlFor="name">Organisation name</label>
        <input
          id="name"
          name="name"
          type="text"
          maxLength={MAX_ORGANIZATION_NAME_LENGTH}
          defaultValue={organization?.name ?? ""}
          aria-invalid={state?.fieldErrors?.name ? true : undefined}
          aria-describedby={state?.fieldErrors?.name ? "name-error" : undefined}
          disabled={pending}
        />
        {state?.fieldErrors?.name ? (
          <p id="name-error" role="alert">
            {state.fieldErrors.name}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="country">Country (optional)</label>
        <input
          id="country"
          name="country"
          type="text"
          maxLength={MAX_COUNTRY_LENGTH}
          defaultValue={organization?.country ?? ""}
          aria-invalid={state?.fieldErrors?.country ? true : undefined}
          aria-describedby={state?.fieldErrors?.country ? "country-error" : undefined}
          disabled={pending}
        />
        {state?.fieldErrors?.country ? (
          <p id="country-error" role="alert">
            {state.fieldErrors.country}
          </p>
        ) : null}
      </div>

      <button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Save organisation"}
      </button>

      {state?.error ? <p role="alert">{state.error}</p> : null}
      {state?.message ? <p role="status">{state.message}</p> : null}
    </form>
  );
}
