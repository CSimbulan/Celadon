import { describe, expect, it } from "vitest";
import { oauthEmailVerified } from "./oauth";

describe("oauthEmailVerified", () => {
  it("trusts a Google email only when Google verified it", () => {
    const email = "ann@example.com";
    expect(oauthEmailVerified("google", { email, profile: { email_verified: true } })).toBe(true);
    expect(oauthEmailVerified("google", { email, profile: { email_verified: false } })).toBe(false);
    expect(oauthEmailVerified("google", { email, profile: {} })).toBe(false);
    expect(oauthEmailVerified("google", { email: null, profile: { email_verified: true } })).toBe(
      false,
    );
  });
});
