"use client";

import { useActionState } from "react";
import { saveProfileAction, submitProfileAction, type ProfileFormState } from "../actions";

type SkillOption = { id: number; name: string };

type ProfileValues = {
  headline: string | null;
  bio: string | null;
  availability: string | null;
  hourly_rate_usd: number | string | null;
} | null;

const AVAILABILITY_LABELS: Record<string, string> = {
  full_time: "Full time",
  part_time: "Part time",
  contract: "Contract",
};

export function TalentProfileForm({
  skills,
  profile,
  selectedSkillIds,
}: {
  skills: SkillOption[];
  profile: ProfileValues;
  selectedSkillIds: number[];
}) {
  const [state, formAction, pending] = useActionState<ProfileFormState, FormData>(
    saveProfileAction,
    undefined,
  );

  // Remount after a successful save so the fields show the saved values.
  return (
    <form key={state?.savedAt ?? "initial"} action={formAction} noValidate>
      <div>
        <label htmlFor="headline">Headline</label>
        <input
          id="headline"
          name="headline"
          type="text"
          maxLength={150}
          defaultValue={profile?.headline ?? ""}
          aria-invalid={Boolean(state?.fieldErrors?.headline)}
        />
        {state?.fieldErrors?.headline ? <p role="alert">{state.fieldErrors.headline}</p> : null}
      </div>

      <div>
        <label htmlFor="bio">About you</label>
        <textarea
          id="bio"
          name="bio"
          rows={6}
          maxLength={3000}
          defaultValue={profile?.bio ?? ""}
          aria-invalid={Boolean(state?.fieldErrors?.bio)}
        />
        {state?.fieldErrors?.bio ? <p role="alert">{state.fieldErrors.bio}</p> : null}
      </div>

      <div>
        <label htmlFor="availability">Availability</label>
        <select id="availability" name="availability" defaultValue={profile?.availability ?? ""}>
          <option value="">Choose one</option>
          {Object.entries(AVAILABILITY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {state?.fieldErrors?.availability ? (
          <p role="alert">{state.fieldErrors.availability}</p>
        ) : null}
      </div>

      <div>
        <label htmlFor="hourlyRate">Hourly rate (USD)</label>
        <input
          id="hourlyRate"
          name="hourlyRate"
          type="number"
          min={0}
          max={1000}
          step="0.01"
          defaultValue={profile?.hourly_rate_usd ?? ""}
          aria-invalid={Boolean(state?.fieldErrors?.hourlyRate)}
        />
        {state?.fieldErrors?.hourlyRate ? (
          <p role="alert">{state.fieldErrors.hourlyRate}</p>
        ) : null}
      </div>

      <fieldset>
        <legend>Skills</legend>
        {skills.map((skill) => (
          <label key={skill.id}>
            <input
              type="checkbox"
              name="skills"
              value={skill.id}
              defaultChecked={selectedSkillIds.includes(skill.id)}
            />{" "}
            {skill.name}
          </label>
        ))}
      </fieldset>

      <button type="submit" disabled={pending}>
        {pending ? "Saving..." : "Save profile"}
      </button>

      {state?.error ? <p role="alert">{state.error}</p> : null}
      {state?.message ? <p role="status">{state.message}</p> : null}
    </form>
  );
}

export function SubmitProfileForm({ disabled }: { disabled: boolean }) {
  const [state, formAction, pending] = useActionState<ProfileFormState, FormData>(
    submitProfileAction,
    undefined,
  );

  return (
    <form action={formAction}>
      <button type="submit" disabled={disabled || pending}>
        {pending ? "Submitting..." : "Submit for review"}
      </button>
      {state?.error ? <p role="alert">{state.error}</p> : null}
      {state?.message ? <p role="status">{state.message}</p> : null}
    </form>
  );
}
