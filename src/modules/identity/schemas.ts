import { z } from "zod";

export const ROLE_CHOICES = ["talent", "client"] as const;

/** Bcrypt, used by the auth service, only considers the first 72 bytes of a password. */
const MAX_PASSWORD_BYTES = 72;
const MIN_PASSWORD_CHARACTERS = 12;

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Enter your email address.")
  .max(254, "Email address is too long.")
  .email("Enter a valid email address.");

const passwordSchema = z
  .string()
  .min(MIN_PASSWORD_CHARACTERS, `Password must be at least ${MIN_PASSWORD_CHARACTERS} characters.`)
  .refine(
    (password) => new TextEncoder().encode(password).length <= MAX_PASSWORD_BYTES,
    `Password must be ${MAX_PASSWORD_BYTES} bytes or fewer.`,
  );

export const signUpSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  fullName: z
    .string()
    .trim()
    .min(1, "Enter your name.")
    .max(200, "Name is too long."),
  role: z.enum(ROLE_CHOICES, { error: "Choose talent or client." }),
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, "Enter your password.")
    .max(MAX_PASSWORD_BYTES, "Password is too long."),
});

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

/** A new password chosen after a reset link, typed twice to catch typos. */
export const newPasswordSchema = z
  .object({
    password: passwordSchema,
    confirm: z.string(),
  })
  .refine((value) => value.password === value.confirm, {
    message: "The passwords do not match.",
    path: ["confirm"],
  });

export type NewPasswordInput = z.infer<typeof newPasswordSchema>;

