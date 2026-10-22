import { describe, it, expect } from "vitest";
import { saveDraftInputSchema, correctScorecardInputSchema, finalizeMatchInputSchema } from "../schemas/match";
import { createTournamentInputSchema } from "../schemas/tournament";
import { loginInputSchema } from "../schemas/auth";
import { systemSettingsSchema } from "../settings";
import { toCsv, parseCsv, csvToObjects } from "../csv";

describe("shared schemas", () => {
  it("login schema normalizes email", () => {
    const r = loginInputSchema.parse({ email: "  A@B.COM ", password: "x" });
    expect(r.email).toBe("a@b.com");
  });
  it("tournament defaults", () => {
    const r = createTournamentInputSchema.parse({
      name: "Cup",
      startDate: "2026-01-01",
      venue: "Ground",
    });
    expect(r.oversPerInnings).toBe(20);
    expect(r.playersPerSide).toBe(11);
  });
  it("settings schema applies defaults", () => {
    const s = systemSettingsSchema.parse({});
    expect(s.wideRuns).toBe(1);
    expect(s.pointsForWin).toBe(2);
    expect(s.minInningsForAverages).toBe(3);
  });
  it("scoring draft/finalize schemas accept reasonable payloads", () => {
    const d = saveDraftInputSchema.parse({
      version: 0,
      data: {
        teamAPlayers: [],
        teamBPlayers: [],
        innings: [],
        dataCompleteness: "FULL",
      },
    });
    expect(d.version).toBe(0);
    expect(correctScorecardInputSchema.parse({ data: d.data, reason: "correction reason" }).reason.length).toBeGreaterThan(4);
    expect(finalizeMatchInputSchema.parse({}).expectedVersion).toBeUndefined();
  });
});

describe("CSV", () => {
  it("round-trips with quotes and commas", () => {
    const csv = toCsv(["name", "note"], [["A, B", 'has "quotes"']]);
    const p = parseCsv(csv);
    expect(p.headers).toEqual(["name", "note"]);
    expect(p.rows[0][0]).toBe("A, B");
    expect(p.rows[0][1]).toBe('has "quotes"');
    expect(csvToObjects(p)[0].name).toBe("A, B");
  });
});
