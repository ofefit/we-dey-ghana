"use server";

import { redirect } from "next/navigation";
import { loadConfig } from "@/shared/config/env";
import { createSupabaseServerClient } from "@/shared/supabase/server";
import { fieldErrorsFrom } from "@/shared/validation/field-errors";
import { signInSchema, signUpSchema } from "./schemas";

export type AuthFormState =
  | { error?: string; fieldErrors?: Record<string, string>; message?: string }
  | undefined;

const SIGN_UP_FAILED = "We could not create your account. Check your details and try again.";
const SIGN_IN_FAILED = "Email or password is incorrect.";
const EMAIL_NOT_CONFIRMED = "Confirm your email address first. Check your inbox for the link.";
const SOMETHING_WENT_WRONG = "Something went wrong. Please try again.";

/** Logs the failure type only. Never log emails, passwords, or tokens. */
function logAuthFailure(action: string, err: unknown): void {
  const kind = err instanceof Error ? err.name : "unknown";
  console.error(`[auth] ${action} failed: ${kind}`);
}

export async function signUpAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signUpSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    fullName: formData.get("fullName"),
    role: formData.get("role"),
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  try {
    const { APP_URL } = loadConfig();
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: { full_name: parsed.data.fullName, role: parsed.data.role },
        emailRedirectTo: new URL("/auth/callback", APP_URL).toString(),
      },
    });
    if (error) {
      logAuthFailure("sign-up", error);
      return { error: SIGN_UP_FAILED };
    }
  } catch (err) {
    logAuthFailure("sign-up", err);
    return { error: SOMETHING_WENT_WRONG };
  }

  // Same response whether or not the address already has an account, so this
  // form cannot be used to discover who is registered.
  return { message: "Check your email to confirm your account, then sign in." };
}

export async function signInAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error) };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) {
      logAuthFailure("sign-in", error);
      // Only returned once the password is correct, so it reveals nothing new.
      if (error.code === "email_not_confirmed") {
        return { error: EMAIL_NOT_CONFIRMED };
      }
      return { error: SIGN_IN_FAILED };
    }
  } catch (err) {
    logAuthFailure("sign-in", err);
    return { error: SOMETHING_WENT_WRONG };
  }

  redirect("/dashboard");
}

export async function signOutAction(): Promise<void> {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  } catch (err) {
    logAuthFailure("sign-out", err);
  }
  redirect("/login");
}
