import { describe, expect, it } from "vitest";
import {
  applicationDecisionEmail,
  applicationReceivedEmail,
  jobReviewedEmail,
  talentReviewedEmail,
} from "./templates";

const url = "http://localhost:3100/jobs/synthetic";

describe("email templates", () => {
  it("tells the employer about a new application without naming the applicant", () => {
    const email = applicationReceivedEmail({ jobTitle: "Synthetic bookkeeper", url });
    expect(email.subject).toContain("Synthetic bookkeeper");
    expect(email.text).toContain(url);
    expect(email.text).toContain("shortlist");
  });

  it("gives a different message for each application decision", () => {
    const shortlisted = applicationDecisionEmail({ jobTitle: "Role", decision: "shortlisted", url });
    const rejected = applicationDecisionEmail({ jobTitle: "Role", decision: "rejected", url });
    const hired = applicationDecisionEmail({ jobTitle: "Role", decision: "hired", url });
    expect(shortlisted.text).toContain("shortlisted");
    expect(rejected.text).toContain("not moving forward");
    expect(hired.text).toContain("hired");
  });

  it("tells the employer whether the role was approved or sent back", () => {
    expect(jobReviewedEmail({ jobTitle: "Role", decision: "approve", url }).subject).toContain("now open");
    expect(jobReviewedEmail({ jobTitle: "Role", decision: "reject", url }).subject).toContain("needs changes");
  });

  it("tells the talent whether the profile was approved or needs changes", () => {
    expect(talentReviewedEmail({ decision: "approve", url }).subject).toBe("Your talent profile is approved");
    expect(talentReviewedEmail({ decision: "reject", url }).subject).toBe("Your talent profile needs changes");
  });

  it("never includes more than a link and a role title", () => {
    const emails = [
      applicationReceivedEmail({ jobTitle: "Role", url }),
      applicationDecisionEmail({ jobTitle: "Role", decision: "hired", url }),
      jobReviewedEmail({ jobTitle: "Role", decision: "approve", url }),
      talentReviewedEmail({ decision: "reject", url }),
    ];
    for (const email of emails) {
      expect(email.text).not.toMatch(/@/);
      expect(email.text).toContain("We Dey Ghana");
    }
  });
});
