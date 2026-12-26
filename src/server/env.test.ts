import { describe, expect, it } from "vitest";
import { liveProblems } from "./env";

const good = {
  CRON_SECRET: "a".repeat(64), HANDOVER_CODE_SECRET: "b".repeat(64), EMAIL_PROVIDER: "smtp", SMTP_HOST: "smtp.resend.com", SMTP_PASS: "x",
  EMAIL_FROM: "Laao <no-reply@laao.in>", FX_PROVIDER: "frankfurter", NEXT_PUBLIC_SITE_URL: "https://laao.in",
};
describe("liveProblems", () => {
  it("accepts a complete live setup", () => expect(liveProblems(good)).toEqual([]));
  it("refuses the secrets that are public in this repository", () => {
    expect(liveProblems({ ...good, HANDOVER_CODE_SECRET: "dev-handover-secret-change-me-0123456789" })[0]).toContain("HANDOVER_CODE_SECRET");
    expect(liveProblems({ ...good, CRON_SECRET: undefined })[0]).toContain("CRON_SECRET");
  });
  it("refuses mock mail, mock rates, test senders and plain http", () => {
    expect(liveProblems({ ...good, EMAIL_PROVIDER: "mock" })).toHaveLength(1);
    expect(liveProblems({ ...good, FX_PROVIDER: "mock" })).toHaveLength(1);
    expect(liveProblems({ ...good, EMAIL_FROM: "Laao <onboarding@resend.dev>" })).toHaveLength(1);
    expect(liveProblems({ ...good, NEXT_PUBLIC_SITE_URL: "http://localhost:3000" })).toHaveLength(1);
  });
});
