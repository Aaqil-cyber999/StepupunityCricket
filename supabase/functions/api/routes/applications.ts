import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { photoUrlSchema, playingRoleSchema } from "@stepup/shared";
import { db, schema } from "../lib/db/client.ts";

const submitApplicationSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name.").max(100),
  displayName: z.string().trim().max(80).optional().or(z.literal("")),
  contactNumber: z
    .string()
    .trim()
    .min(7, "Please enter a valid contact number.")
    .max(30),
  playingRole: playingRoleSchema,
  photoUrl: photoUrlSchema.optional().or(z.literal("")),
  bio: z.string().trim().max(2000).optional().or(z.literal("")),
});

export function normalizeContact(value: string): string {
  return value.replace(/[\s\-().]/g, "");
}

function publicApplication(application: {
  id: string;
  fullName: string;
  displayName: string | null;
  playingRole: string;
  photoUrl: string | null;
  bio: string | null;
  status: string;
  submittedAt: string;
  playerId: string | null;
}) {
  return {
    id: application.id,
    fullName: application.fullName,
    displayName: application.displayName,
    playingRole: application.playingRole,
    photoUrl: application.photoUrl,
    bio: application.bio,
    status: application.status,
    submittedAt: new Date(application.submittedAt).toISOString(),
    playerId: application.playerId,
  };
}

export const publicApplicationsRouter = new Hono();

publicApplicationsRouter.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = submitApplicationSchema.safeParse(body);
  if (!input.success) {
    return c.json(
      {
        error: "INVALID_INPUT",
        message:
          input.error.issues[0]?.message ?? "The submitted values are not valid.",
      },
      400,
    );
  }

  const data = input.data;
  const contact = normalizeContact(data.contactNumber);

  const pending = await db
    .select({ contactNumber: schema.playerApplications.contactNumber })
    .from(schema.playerApplications)
    .where(eq(schema.playerApplications.status, "PENDING"));

  if (pending.some((row) => normalizeContact(row.contactNumber) === contact)) {
    return c.json(
      {
        error: "DUPLICATE_APPLICATION",
        message:
          "A registration with this contact number is already pending admin approval.",
      },
      409,
    );
  }

  const [application] = await db
    .insert(schema.playerApplications)
    .values({
      id: crypto.randomUUID(),
      fullName: data.fullName,
      displayName: data.displayName || null,
      contactNumber: data.contactNumber,
      playingRole: data.playingRole,
      photoUrl: data.photoUrl || null,
      bio: data.bio || null,
    })
    .returning();

  return c.json(
    { ok: true, application: publicApplication(application!) },
    201,
  );
});
