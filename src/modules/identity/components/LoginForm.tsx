"use client";

import { useActionState } from "react";
import { signInAction, type AuthFormState } from "../actions";

export function LoginForm() {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(
    signInAction,
    undefined,
  );

  return (
    <form action={formAction} noValidate>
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
        <label htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          maxLength={72}
          required
          aria-invalid={Boolean(state?.fieldErrors?.password)}
        />
        {state?.fieldErrors?.password ? <p role="alert">{state.fieldErrors.password}</p> : null}
      </div>

      <button type="submit" disabled={pending}>
        {pending ? "Signing in..." : "Sign in"}
      </button>

      {state?.error ? <p role="alert">{state.error}</p> : null}
    </form>
  );
}
