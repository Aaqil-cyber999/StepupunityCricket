import { describe, expect, it } from "vitest";
import { buildMatchNumberMap, formatMatchNumber } from "./matchNumber.js";

describe("matchNumber", () => {
  it("formats 0-based match indices with M-001 zero padding", () => {
    expect(formatMatchNumber(0)).toBe("M-001");
    expect(formatMatchNumber(8)).toBe("M-009");
    expect(formatMatchNumber(11)).toBe("M-012");
    expect(formatMatchNumber(104)).toBe("M-105");
  });

  it("assigns sequential M-001.. numbers ordered by scheduledAt then createdAt then id", () => {
    const map = buildMatchNumberMap([
      {
        id: "m-b",
        tournamentId: "t-1",
        scheduledAt: new Date("2026-12-16T10:00:00Z"),
        createdAt: new Date("2026-12-15T01:00:00Z"),
      },
      {
        id: "m-a",
        tournamentId: "t-1",
        scheduledAt: new Date("2026-12-15T10:00:00Z"),
        createdAt: new Date("2026-12-15T02:00:00Z"),
      },
      {
        id: "m-c",
        tournamentId: "t-1",
        scheduledAt: new Date("2026-12-16T10:00:00Z"),
        createdAt: new Date("2026-12-15T00:30:00Z"),
      },
    ]);

    expect(map.get("m-a")).toBe("M-001");
    expect(map.get("m-c")).toBe("M-002");
    expect(map.get("m-b")).toBe("M-003");
  });
});
