"use client";

import { useActionState } from "react";
import { signUpAction, type AuthFormState } from "../actions";

export function SignUpForm() {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(
    signUpAction,
    undefined,
  );

  return (
    <form action={formAction} noValidate>
      <div>
        <label htmlFor="fullName">Full name</label>
        <input
          id="fullName"
          name="fullName"
          type="text"
          autoComplete="name"
          maxLength={200}
          required
          aria-invalid={Boolean(state?.fieldErrors?.fullName)}
        />
        {state?.fieldErrors?.fullName ? <p role="alert">{state.fieldErrors.fullName}</p> : null}
      </div>

      <div>
        <label htmlFor="email">Email address</label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          maxLength={254}
          required
          aria-invalid={Boolean(state?.fieldErrors?.email)}
        />
        {state?.fieldErrors?.email ? <p role="alert">{state.fieldErrors.email}</p> : null}
      </div>

      <div>
        <label htmlFor="password">Password (at least 12 characters)</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={72}
          required
          aria-invalid={Boolean(state?.fieldErrors?.password)}
        />
        {state?.fieldErrors?.password ? <p role="alert">{state.fieldErrors.password}</p> : null}
      </div>

      <fieldset>
        <legend>I am signing up as</legend>
        <label>
          <input type="radio" name="role" value="talent" defaultChecked /> Talent looking for remote work
        </label>
        <label>
          <input type="radio" name="role" value="client" /> Business hiring remote talent
        </label>
        {state?.fieldErrors?.role ? <p role="alert">{state.fieldErrors.role}</p> : null}
      </fieldset>

      <button type="submit" disabled={pending}>
        {pending ? "Creating account..." : "Create account"}
      </button>

      {state?.error ? <p role="alert">{state.error}</p> : null}
      {state?.message ? <p role="status">{state.message}</p> : null}
    </form>
  );
}
