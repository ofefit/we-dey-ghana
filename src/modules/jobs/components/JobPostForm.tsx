"use client";

import { useActionState, useState } from "react";
import { saveJobPostAction, type JobFormState } from "../actions";
import {
  EDUCATION_LABELS,
  EDUCATION_LEVELS,
  GHANA_REGIONS,
  MAX_CITY_LENGTH,
  MAX_HOURLY_RATE,
  PAY_CURRENCIES,
  WORK_TYPE_LABELS,
  WORK_TYPES,
  type LocationType,
} from "../labels";
import { MAX_JOB_DESCRIPTION_LENGTH, MAX_JOB_TITLE_LENGTH } from "../schemas";

type JobValues = {
  id: string;
  title: string;
  description: string;
  location_type: LocationType;
  region: string | null;
  city: string | null;
  pay_min_hourly: number | string | null;
  pay_max_hourly: number | string | null;
  pay_currency: string | null;
  work_types: string[];
  min_education: string | null;
};

/** Creates a new role when no values are given, or edits an existing draft. */
export function JobPostForm({ job }: { job?: JobValues }) {
  const [state, formAction, pending] = useActionState<JobFormState, FormData>(
    saveJobPostAction,
    undefined,
  );
  const [locationType, setLocationType] = useState<LocationType>(job?.location_type ?? "region");

  const errors = state?.fieldErrors ?? {};
  const describedBy = (field: string) => (errors[field] ? `${field}-error` : undefined);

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
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={describedBy("title")}
          disabled={pending}
        />
        {errors.title ? <p id="title-error" role="alert">{errors.title}</p> : null}
      </div>

      <div>
        <label htmlFor="description">Describe the role</label>
        <textarea
          id="description"
          name="description"
          maxLength={MAX_JOB_DESCRIPTION_LENGTH}
          defaultValue={job?.description ?? ""}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={describedBy("description")}
          disabled={pending}
        />
        {errors.description ? (
          <p id="description-error" role="alert">{errors.description}</p>
        ) : null}
      </div>

      <fieldset>
        <legend>Where is the work?</legend>
        {errors.locationType ? <p role="alert">{errors.locationType}</p> : null}
        <label>
          <input
            type="radio"
            name="locationType"
            value="region"
            checked={locationType === "region"}
            onChange={() => setLocationType("region")}
            disabled={pending}
          />
          In a region of Ghana
        </label>
        <label>
          <input
            type="radio"
            name="locationType"
            value="remote"
            checked={locationType === "remote"}
            onChange={() => setLocationType("remote")}
            disabled={pending}
          />
          Remote, from anywhere
        </label>
      </fieldset>

      {locationType === "region" ? (
        <>
          <div>
            <label htmlFor="region">Region</label>
            <select
              id="region"
              name="region"
              defaultValue={job?.region ?? ""}
              aria-invalid={errors.region ? true : undefined}
              aria-describedby={describedBy("region")}
              disabled={pending}
            >
              <option value="">Choose a region</option>
              {GHANA_REGIONS.map((region) => (
                <option key={region} value={region}>
                  {region}
                </option>
              ))}
            </select>
            {errors.region ? <p id="region-error" role="alert">{errors.region}</p> : null}
          </div>

          <div>
            <label htmlFor="city">City or district (optional)</label>
            <input
              id="city"
              name="city"
              type="text"
              maxLength={MAX_CITY_LENGTH}
              defaultValue={job?.city ?? ""}
              aria-invalid={errors.city ? true : undefined}
              aria-describedby={describedBy("city")}
              disabled={pending}
            />
            {errors.city ? <p id="city-error" role="alert">{errors.city}</p> : null}
          </div>
        </>
      ) : null}

      <fieldset>
        <legend>Hourly pay range</legend>
        <div>
          <label htmlFor="payMin">Minimum</label>
          <input
            id="payMin"
            name="payMin"
            type="number"
            min={0}
            max={MAX_HOURLY_RATE}
            step="0.01"
            defaultValue={job?.pay_min_hourly ?? ""}
            aria-invalid={errors.payMin ? true : undefined}
            aria-describedby={describedBy("payMin")}
            disabled={pending}
          />
          {errors.payMin ? <p id="payMin-error" role="alert">{errors.payMin}</p> : null}
        </div>
        <div>
          <label htmlFor="payMax">Maximum</label>
          <input
            id="payMax"
            name="payMax"
            type="number"
            min={0}
            max={MAX_HOURLY_RATE}
            step="0.01"
            defaultValue={job?.pay_max_hourly ?? ""}
            aria-invalid={errors.payMax ? true : undefined}
            aria-describedby={describedBy("payMax")}
            disabled={pending}
          />
          {errors.payMax ? <p id="payMax-error" role="alert">{errors.payMax}</p> : null}
        </div>
        <input type="hidden" name="payCurrency" value={PAY_CURRENCIES[0]} />
        <p>Pay is in US dollars (USD).</p>
      </fieldset>

      <fieldset>
        <legend>Type of work (choose one or more)</legend>
        {errors.workTypes ? <p role="alert">{errors.workTypes}</p> : null}
        {WORK_TYPES.map((type) => (
          <label key={type}>
            <input
              type="checkbox"
              name="workTypes"
              value={type}
              defaultChecked={job?.work_types.includes(type) ?? false}
              disabled={pending}
            />
            {WORK_TYPE_LABELS[type]}
          </label>
        ))}
      </fieldset>

      <div>
        <label htmlFor="minEducation">Minimum education (optional)</label>
        <select
          id="minEducation"
          name="minEducation"
          defaultValue={job?.min_education ?? ""}
          aria-invalid={errors.minEducation ? true : undefined}
          aria-describedby={describedBy("minEducation")}
          disabled={pending}
        >
          <option value="">Not required</option>
          {EDUCATION_LEVELS.map((level) => (
            <option key={level} value={level}>
              {EDUCATION_LABELS[level]}
            </option>
          ))}
        </select>
        {errors.minEducation ? (
          <p id="minEducation-error" role="alert">{errors.minEducation}</p>
        ) : null}
      </div>

      <button type="submit" disabled={pending}>
        {pending ? "Saving..." : job ? "Save changes" : "Save as draft"}
      </button>

      {state?.error ? <p role="alert">{state.error}</p> : null}
    </form>
  );
}
