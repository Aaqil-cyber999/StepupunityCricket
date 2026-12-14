import { Hono } from "hono";
import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import {
  createPlayerInputSchema,
  playerQuerySchema,
  updatePlayerInputSchema,
} from "@stepup/shared";
import { db, schema } from "../../lib/db/client.ts";
import type { AppVariables } from "../../lib/requireAdmin.ts";
import {
  deleteStoredPhoto,
  storePlayerPhotoFromContext,
} from "../../lib/photoUpload.ts";
import { fail, invalidInput, recordAudit } from "./shared.ts";

export const playersRouter = new Hono<{ Variables: AppVariables }>();

playersRouter.get("/", async (c) => {
  const query = playerQuerySchema.safeParse({
    q: c.req.query("q") || undefined,
    role: c.req.query("role") || undefined,
    active: c.req.query("active") || undefined,
    sort: c.req.query("sort") || undefined,
    order: c.req.query("order") || undefined,
    page: c.req.query("page") || undefined,
    pageSize: c.req.query("pageSize") || undefined,
  });
  if (!query.success) return invalidInput(c, query.error.issues);
  const { q, role, active, sort, order, page, pageSize } = query.data;

  const conditions = [isNull(schema.players.mergedIntoId)];
  if (role) conditions.push(eq(schema.players.playingRole, role));
  if (active === "true") conditions.push(eq(schema.players.isActive, true));
  if (active === "false") conditions.push(eq(schema.players.isActive, false));
  if (q) {
    conditions.push(
      or(
        ilike(schema.players.firstName, `%${q}%`),
        ilike(schema.players.lastName, `%${q}%`),
        ilike(schema.players.displayName, `%${q}%`),
      )!,
    );
  }

  const rows = await db.query.players.findMany({
    where: and(...conditions),
    with: {
      teamMemberships: {
        where: isNull(schema.teamMemberships.leftAt),
        orderBy: [desc(schema.teamMemberships.joinedAt)],
        with: {
          team: {
            columns: { id: true, name: true, shortName: true, colorHex: true },
            with: { tournament: { columns: { id: true, name: true } } },
          },
        },
      },
      playerStatCaches: {
        columns: { matchesPlayed: true, runs: true, wickets: true, catches: true },
      },
    },
  });

  const dir = order === "asc" ? 1 : order === "desc" ? -1 : sort === "name" ? 1 : -1;
  const sorted = rows
    .map(({ teamMemberships, playerStatCaches, ...rest }) => ({
      ...rest,
      memberships: teamMemberships,
      statCache: playerStatCaches[0] ?? null,
    }))
    .sort((a, b) => {
      if (sort === "runs") {
        const diff = (a.statCache?.runs ?? 0) - (b.statCache?.runs ?? 0);
        return diff !== 0 ? diff * dir : a.lastName.localeCompare(b.lastName);
      }
      if (sort === "wickets") {
        const diff = (a.statCache?.wickets ?? 0) - (b.statCache?.wickets ?? 0);
        return diff !== 0 ? diff * dir : a.lastName.localeCompare(b.lastName);
      }
      if (sort === "catches") {
        const diff = (a.statCache?.catches ?? 0) - (b.statCache?.catches ?? 0);
        return diff !== 0 ? diff * dir : a.lastName.localeCompare(b.lastName);
      }
      if (sort === "newest") {
        return (
          (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * dir
        );
      }
      const last = a.lastName.localeCompare(b.lastName) * dir;
      return last !== 0 ? last : a.firstName.localeCompare(b.firstName) * dir;
    });

  const total = sorted.length;
  const items = sorted.slice((page - 1) * pageSize, page * pageSize);

  c.header("Cache-Control", "no-store");
  return c.json({ items, page, pageSize, total });
});

playersRouter.post("/", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = createPlayerInputSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);

  const now = new Date().toISOString();
  const data = input.data;
  const [player] = await db
    .insert(schema.players)
    .values({
      id: crypto.randomUUID(),
      ...data,
      dateOfBirth:
        data.dateOfBirth instanceof Date
          ? data.dateOfBirth.toISOString()
          : data.dateOfBirth ?? null,
      displayName: data.displayName || null,
      bio: data.bio || null,
      photoUrl: data.photoUrl || null,
      createdAt: now,
      updatedAt: now,
    } as typeof schema.players.$inferInsert)
    .returning();

  await recordAudit(c, "PLAYER_CREATE", "Player", player!.id, { after: player });
  return c.json(player, 201);
});

playersRouter.patch("/:id", async (c) => {
  const body = await c.req.json().catch(() => null);
  const input = updatePlayerInputSchema.safeParse(body);
  if (!input.success) return invalidInput(c, input.error.issues);

  const existing = await db.query.players.findFirst({
    where: eq(schema.players.id, c.req.param("id")),
  });
  if (!existing) return fail(c, 404, "NOT_FOUND", "Player not found.");

  const data = { ...input.data } as Record<string, unknown>;
  if (data.dateOfBirth instanceof Date) {
    data.dateOfBirth = data.dateOfBirth.toISOString();
  }

  const [player] = await db
    .update(schema.players)
    .set({
      ...data,
      updatedAt: new Date().toISOString(),
    } as Partial<typeof schema.players.$inferInsert>)
    .where(eq(schema.players.id, existing.id))
    .returning();

  if (
    input.data.photoUrl !== undefined &&
    existing.photoUrl &&
    existing.photoUrl !== player!.photoUrl
  ) {
    await deleteStoredPhoto(existing.photoUrl);
  }

  await recordAudit(c, "PLAYER_UPDATE", "Player", player!.id, {
    before: existing,
    after: player,
  });

  return c.json(player);
});

playersRouter.post("/:id/photo", async (c) => {
  const playerId = c.req.param("id");
  const existing = await db.query.players.findFirst({
    where: eq(schema.players.id, playerId),
  });
  if (!existing) return fail(c, 404, "NOT_FOUND", "Player not found.");

  const stored = await storePlayerPhotoFromContext(c);
  if (stored instanceof Response) return stored;

  const [player] = await db
    .update(schema.players)
    .set({ photoUrl: stored.url, updatedAt: new Date().toISOString() })
    .where(eq(schema.players.id, existing.id))
    .returning();

  if (existing.photoUrl && existing.photoUrl !== stored.url) {
    await deleteStoredPhoto(existing.photoUrl);
  }

  await recordAudit(c, "PLAYER_PHOTO_UPDATE", "Player", player!.id, {
    before: { photoUrl: existing.photoUrl },
    after: { photoUrl: player!.photoUrl },
  });

  return c.json({ player, photo: stored });
});

playersRouter.delete("/:id/photo", async (c) => {
  const playerId = c.req.param("id");
  const existing = await db.query.players.findFirst({
    where: eq(schema.players.id, playerId),
  });
  if (!existing) return fail(c, 404, "NOT_FOUND", "Player not found.");
  if (!existing.photoUrl) {
    return fail(
      c,
      400,
      "NO_PHOTO",
      "Please upload a valid JPEG, PNG, or WebP image.",
    );
  }

  const [player] = await db
    .update(schema.players)
    .set({ photoUrl: null, updatedAt: new Date().toISOString() })
    .where(eq(schema.players.id, existing.id))
    .returning();

  await deleteStoredPhoto(existing.photoUrl);

  await recordAudit(c, "PLAYER_PHOTO_REMOVE", "Player", player!.id, {
    before: { photoUrl: existing.photoUrl },
    after: { photoUrl: null },
  });

  return c.json({ player });
});
