import { PASSWORD_RULES } from "@/lib/password";
import { z } from "zod";
import { ROOM_ID_PATTERN } from "./id";
import { ROOM_ROLES, ROOM_VISIBILITIES } from "./permissions";

export const roomIdSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(ROOM_ID_PATTERN, "Invalid room ID");

export const roomNameSchema = z.string().trim().min(1, "Name is required").max(80, "Name is too long");

export const visibilitySchema = z.enum(ROOM_VISIBILITIES);
export const roleSchema = z.enum(ROOM_ROLES);

export const joinInputSchema = z.string().trim().min(1, "Enter a room ID or link").max(2048);

export const createRoomSchema = z.object({
  name: roomNameSchema.optional(),
  visibility: visibilitySchema.default("public-link"),
});

export const updateRoomSchema = z
  .object({
    name: roomNameSchema.optional(),
    visibility: visibilitySchema.optional(),
  })
  .refine((v) => v.name !== undefined || v.visibility !== undefined, {
    message: "Nothing to update",
  });

export const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(254),
  role: z.enum(["editor", "viewer"]).default("editor"),
});

export const updateMemberSchema = z.object({
  role: z.enum(["editor", "viewer"]),
});

const boardElementSchema = z
  .object({
    id: z.string().min(1).max(128),
    type: z.enum([
      "rectangle",
      "diamond",
      "ellipse",
      "line",
      "arrow",
      "pencil",
      "text",
      "image",
      "shape",
    ]),
  })
  .passthrough();

export const snapshotSchema = z.object({
  state: z.array(boardElementSchema).max(5000, "Board has too many elements"),
  version: z.number().int().nonnegative().optional(),
});

export const MAX_SNAPSHOT_BYTES = 8 * 1024 * 1024;

export const passwordSchema = z
  .string()
  .max(128, "Password is too long")
  .superRefine((value, context) => {
    const missing = PASSWORD_RULES.find((rule) => !rule.test(value));
    if (missing) context.addIssue({ code: "custom", message: `Password needs: ${missing.label.toLowerCase()}.` });
  });

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Password is required").max(128),
});

export const signUpSchema = signInSchema.extend({
  name: z.string().trim().min(1, "Name is required").max(80, "Name is too long"),
  password: passwordSchema,
});
