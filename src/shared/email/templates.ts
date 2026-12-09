/**
 * Plain-text email wording. Emails carry only role titles and links. They never
 * include profile content, resumes, or applicant names before shortlisting.
 */

export type Email = { subject: string; text: string };

const SIGN_OFF = "\n\nWe Dey Ghana";

export function applicationReceivedEmail(input: { jobTitle: string; url: string }): Email {
  return {
    subject: `New application for ${input.jobTitle}`,
    text:
      `A talent has applied for your role "${input.jobTitle}".\n\n` +
      `Open the role to see the applicant: ${input.url}\n\n` +
      "Names and resumes are shared once you shortlist an applicant." +
      SIGN_OFF,
  };
}

export type ApplicationDecision = "shortlisted" | "rejected" | "hired";

const DECISION_LINES: Record<ApplicationDecision, string> = {
  shortlisted: "The employer has shortlisted your application.",
  rejected: "The employer is not moving forward with your application this time.",
  hired: "Congratulations. The employer has marked you as hired.",
};

export function applicationDecisionEmail(input: {
  jobTitle: string;
  decision: ApplicationDecision;
  url: string;
}): Email {
  return {
    subject: `Update on your application for ${input.jobTitle}`,
    text:
      `${DECISION_LINES[input.decision]}\n\n` +
      `Role: ${input.jobTitle}\n` +
      `Your applications: ${input.url}` +
      SIGN_OFF,
  };
}

export function jobReviewedEmail(input: {
  jobTitle: string;
  decision: "approve" | "reject";
  url: string;
}): Email {
  if (input.decision === "approve") {
    return {
      subject: `Your role "${input.jobTitle}" is now open`,
      text:
        `Your role "${input.jobTitle}" has been approved and is now open to talent.\n\n` +
        `View it: ${input.url}` +
        SIGN_OFF,
    };
  }
  return {
    subject: `Your role "${input.jobTitle}" needs changes`,
    text:
      `Your role "${input.jobTitle}" was sent back to draft. You can edit it and submit it again.\n\n` +
      `Edit it: ${input.url}` +
      SIGN_OFF,
  };
}

export function talentReviewedEmail(input: { decision: "approve" | "reject"; url: string }): Email {
  if (input.decision === "approve") {
    return {
      subject: "Your talent profile is approved",
      text:
        "Your talent profile has been approved. Clients can now see it, and you can apply to open roles.\n\n" +
        `Browse roles: ${input.url}` +
        SIGN_OFF,
    };
  }
  return {
    subject: "Your talent profile needs changes",
    text:
      "Your talent profile was not approved yet. Update it and submit it again when you are ready.\n\n" +
      `Edit your profile: ${input.url}` +
      SIGN_OFF,
  };
}
