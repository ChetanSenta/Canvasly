export const PASSWORD_RULES = [
  { label: "At least 8 characters", test: (value: string) => value.length >= 8 },
  { label: "A number", test: (value: string) => /[0-9]/.test(value) },
  { label: "Upper and lower case letters", test: (value: string) => /[A-Z]/.test(value) && /[a-z]/.test(value) },
] as const;

export const PASSWORD_STRENGTH_LABELS = ["Empty", "Weak", "Fair", "Good", "Strong"] as const;

/** Approximate guessability for feedback only. Never send the password to an estimator. */
export function passwordStrength(password: string): 0 | 1 | 2 | 3 | 4 {
  if (!password) return 0;
  const normalized = password.toLowerCase().replace(/[^a-z0-9]/g, "");
  const predictable = /^(password|qwerty|letmein|admin|welcome|abc123)[0-9]*$/.test(normalized)
    || /^(..{0,4})\1+$/.test(normalized)
    || ["0123456789", "9876543210", "abcdefghijklmnopqrstuvwxyz", "qwertyuiop"].some((sequence) => normalized.length >= 4 && sequence.includes(normalized));
  if (predictable || !PASSWORD_RULES[0].test(password) || new Set(password).size < 5) return 1;
  const categories = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/].filter((category) => category.test(password)).length;
  const diversity = new Set(password.toLowerCase()).size;
  if (password.length >= 16 && diversity >= 10 && categories >= 3) return 4;
  if (password.length >= 11 && diversity >= 7 && categories >= 3) return 3;
  return 2;
}
