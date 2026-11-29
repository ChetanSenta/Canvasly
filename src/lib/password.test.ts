import { describe, expect, it } from "vitest";
import { passwordStrength } from "./password";
import { passwordSchema } from "@/lib/rooms/schemas";

describe("new account password rules", () => {
  it.each(["Aa1", "LongPassword", "lowercase123", "UPPERCASE123", `Aa1${"x".repeat(128)}`])("rejects a password that breaks a rule", (password) => {
    expect(passwordSchema.safeParse(password).success).toBe(false);
  });

  it("accepts a password meeting the displayed rules", () => {
    expect(passwordSchema.safeParse("BriskCedar58").success).toBe(true);
  });
});

describe("password strength feedback", () => {
  it.each([
    ["", 0],
    ["Password123!", 1],
    ["Aa11Aa11Aa11", 1],
    ["Atlas2026", 2],
    ["OrbitPaper53", 3],
    ["Cedar-Brisk-Moon-58", 4],
  ])("classifies %s as %s", (password, score) => {
    expect(passwordStrength(password)).toBe(score);
  });
});
