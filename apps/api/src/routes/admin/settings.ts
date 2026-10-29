import { Router } from "express";
import { Prisma } from "@prisma/client";
import {
  DEFAULT_SETTINGS,
  settingsInputSchema,
  systemSettingsSchema,
} from "@stepup/shared";
import { prisma } from "../../lib/prisma.js";
import { fail, invalidInput, isSuperAdmin, recordAudit } from "./shared.js";

export const settingsRouter = Router();

/** GET /api/v1/admin/settings */
settingsRouter.get("/", async (req, res, next) => {
  try {
    const rows = await prisma.systemSetting.findMany();
    const stored: Record<string, unknown> = {};
    for (const row of rows) stored[row.key] = row.value;

    const parsed = systemSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, ...stored });

    res.set("Cache-Control", "no-store");
    return res.json({
      settings: parsed.success ? parsed.data : DEFAULT_SETTINGS,
      canEdit: isSuperAdmin(req),
      updatedAt: rows.reduce<Date | null>((latest, row) => {
        return !latest || row.updatedAt > latest ? row.updatedAt : latest;
      }, null),
    });
  } catch (error) {
    next(error);
  }
});

/** PUT /api/v1/admin/settings - SUPER_ADMIN only. */
settingsRouter.put("/", async (req, res, next) => {
  try {
    if (!isSuperAdmin(req)) {
      return fail(
        res,
        403,
        "FORBIDDEN",
        "Only a super admin can change system settings.",
      );
    }

    const input = settingsInputSchema.safeParse(req.body);
    if (!input.success) return invalidInput(res, input.error.issues);

    const before = await prisma.systemSetting.findMany();

    await prisma.$transaction(
      Object.entries(input.data).map(([key, value]) =>
        prisma.systemSetting.upsert({
          where: { key },
          update: {
            value: value === null ? Prisma.JsonNull : (value as Prisma.InputJsonValue),
            updatedById: req.admin?.id ?? null,
          },
          create: {
            key,
            value: value === null ? Prisma.JsonNull : (value as Prisma.InputJsonValue),
            updatedById: req.admin?.id ?? null,
          },
        }),
      ),
    );

    await recordAudit(req, "SETTINGS_UPDATE", "SystemSetting", "global", {
      before: before.map((row) => ({ key: row.key, value: row.value })),
      after: input.data,
    });

    return res.json({ settings: input.data, canEdit: true });
  } catch (error) {
    next(error);
  }
});
