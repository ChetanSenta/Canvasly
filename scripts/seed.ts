import dotenv from "dotenv";

dotenv.config({ path: [".env.local", ".env"] });

/**
 * Local/dev seed:
 *   npm run db:seed
 *
 * Creates three demo accounts and one shared board with a small snapshot.
 * Safe to re-run: existing users/rooms are reused.
 */

import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { db } from "../src/db/index";
import {
  accounts,
  boardSnapshots,
  roomMembers,
  rooms,
  users,
} from "../src/db/schema";
import { generateRoomId } from "../src/lib/rooms/id";

const PASSWORD = "password123";

const DEMO_USERS = [
  { email: "demo@liveboard.dev", name: "Demo Owner", color: "#3b82f6" },
  { email: "editor@liveboard.dev", name: "Ellie Editor", color: "#10b981" },
  { email: "viewer@liveboard.dev", name: "Victor Viewer", color: "#f59e0b" },
];

async function ensureUser(input: (typeof DEMO_USERS)[number]) {
  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.email, input.email))
    .limit(1);
  if (existing) return existing;

  const id = randomUUID();
  const [created] = await db
    .insert(users)
    .values({
      id,
      name: input.name,
      email: input.email,
      emailVerified: true,
      color: input.color,
    })
    .returning();

  await db.insert(accounts).values({
    id: randomUUID(),
    accountId: id,
    providerId: "credential",
    userId: id,
    password: await hashPassword(PASSWORD),
  });

  return created;
}

async function main() {
  const [owner, editor, viewer] = await Promise.all(DEMO_USERS.map(ensureUser));

  const existingRooms = await db
    .select()
    .from(rooms)
    .where(eq(rooms.ownerId, owner.id))
    .limit(1);

  let room = existingRooms[0];
  if (!room) {
    const id = generateRoomId();
    [room] = await db
      .insert(rooms)
      .values({
        id,
        name: "Product kickoff",
        ownerId: owner.id,
        visibility: "public-link",
        lastOpenedAt: new Date(),
      })
      .returning();
  }

  await db
    .insert(roomMembers)
    .values([
      { roomId: room.id, userId: owner.id, role: "owner" },
      { roomId: room.id, userId: editor.id, role: "editor" },
      { roomId: room.id, userId: viewer.id, role: "viewer" },
    ])
    .onConflictDoNothing();

  await db
    .insert(boardSnapshots)
    .values({
      roomId: room.id,
      version: 1,
      updatedBy: owner.id,
      state: [
        {
          id: "seed-title",
          type: "text",
          x: 140,
          y: 90,
          width: 420,
          height: 42,
          points: null,
          stroke: "#1f2937",
          strokeWidth: 2,
          strokeStyle: "solid",
          fill: "transparent",
          opacity: 1,
          sloppiness: 1,
          edges: "straight",
          rotation: 0,
          text: "Welcome to Live Board",
          fontSize: 32,
          fontFamily: "Inter",
        },
        {
          id: "seed-card",
          type: "rectangle",
          x: 140,
          y: 160,
          width: 340,
          height: 180,
          points: null,
          stroke: "#1f2937",
          strokeWidth: 2,
          strokeStyle: "solid",
          fill: "#a5b4fc",
          opacity: 1,
          sloppiness: 1,
          edges: "rounded",
          rotation: 0,
          text: "Draw here. Reload — it persists.",
          fontSize: 18,
          fontFamily: "Inter",
        },
        {
          id: "seed-arrow",
          type: "arrow",
          x: 0,
          y: 0,
          width: 0,
          height: 0,
          points: [520, 250, 650, 250],
          stroke: "#ef4444",
          strokeWidth: 2,
          strokeStyle: "solid",
          fill: "transparent",
          opacity: 1,
          sloppiness: 1,
          edges: "straight",
          rotation: 0,
        },
      ],
    })
    .onConflictDoNothing();

  console.log("\nSeed complete.");
  console.log(`  Board:   /r/${room.id}  (${room.name})`);
  console.log("  Sign in:");
  for (const user of DEMO_USERS) {
    console.log(`    ${user.email} / ${PASSWORD}  (${user.name})`);
  }
  console.log("");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  });
