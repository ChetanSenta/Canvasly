import { describe, expect, it } from "vitest";
import {
  canAccessRoom,
  canChangeMember,
  canEdit,
  canManageMembers,
  canManageRoom,
} from "./permissions";

describe("room permissions", () => {
  it("lets owners and editors edit, but not viewers/guests without a role", () => {
    expect(canEdit("owner")).toBe(true);
    expect(canEdit("editor")).toBe(true);
    expect(canEdit("viewer")).toBe(false);
    expect(canEdit(null)).toBe(false);
    expect(canEdit(undefined)).toBe(false);
  });

  it("restricts room management to owners", () => {
    expect(canManageRoom("owner")).toBe(true);
    expect(canManageRoom("editor")).toBe(false);
    expect(canManageRoom("viewer")).toBe(false);
    expect(canManageMembers("owner")).toBe(true);
    expect(canManageMembers("editor")).toBe(false);
  });

  it("allows public-link access for guests but private only for members", () => {
    expect(canAccessRoom({ visibility: "public-link", role: null, isSignedIn: false })).toBe(true);
    expect(canAccessRoom({ visibility: "public-link", role: null, isSignedIn: true })).toBe(true);
    expect(canAccessRoom({ visibility: "private", role: null, isSignedIn: false })).toBe(false);
    expect(canAccessRoom({ visibility: "private", role: null, isSignedIn: true })).toBe(false);
    expect(canAccessRoom({ visibility: "private", role: "viewer", isSignedIn: true })).toBe(true);
  });

  it("never lets an owner be demoted/removed and never edits self via member API", () => {
    expect(
      canChangeMember({ actorRole: "owner", targetRole: "editor", isSelf: false })
    ).toBe(true);
    expect(
      canChangeMember({ actorRole: "owner", targetRole: "owner", isSelf: false })
    ).toBe(false);
    expect(
      canChangeMember({ actorRole: "owner", targetRole: "editor", isSelf: true })
    ).toBe(false);
    expect(
      canChangeMember({ actorRole: "editor", targetRole: "viewer", isSelf: false })
    ).toBe(false);
    expect(
      canChangeMember({
        actorRole: "owner",
        targetRole: "viewer",
        isSelf: false,
        nextRole: "owner",
      })
    ).toBe(false);
  });
});
