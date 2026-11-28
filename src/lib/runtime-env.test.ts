import { describe, expect, it } from "vitest";
import { validateProductionEnv } from "./runtime-env";

const valid = {
  DATABASE_URL: "postgres://database.example.com/live_board",
  BETTER_AUTH_URL: "https://board.example.com",
  BETTER_AUTH_SECRET: "fixture-only".repeat(4),
  NEXT_PUBLIC_WEBRTC_SIGNALING_URLS: "wss://signal.example.com",
};

describe("production configuration", () => {
  it("accepts a configured HTTPS deployment", () => {
    expect(() => validateProductionEnv(valid)).not.toThrow();
  });

  it("names invalid variables without including their contents", () => {
    const secret = "fixture-short";
    expect(() => validateProductionEnv({
      ...valid,
      BETTER_AUTH_SECRET: secret,
      NEXT_PUBLIC_WEBRTC_SIGNALING_URLS: "ws://signal.example.com",
    })).toThrow(/^Invalid Live Board production configuration: BETTER_AUTH_SECRET, NEXT_PUBLIC_WEBRTC_SIGNALING_URLS$/);
  });
});
