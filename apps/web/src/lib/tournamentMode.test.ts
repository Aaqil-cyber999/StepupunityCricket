import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  getTournamentAccessMode,
  partitionTournamentsByMode,
  setTournamentAccessMode,
} from "./tournamentMode";

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe("tournamentMode", () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    const storage = createMemoryStorage();
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: storage },
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, "window", {
      value: originalWindow,
      configurable: true,
      writable: true,
    });
  });

  it("defaults ACTIVE tournaments to LIVE and COMPLETED tournaments to READ_ONLY", () => {
    expect(getTournamentAccessMode({ id: "t1", status: "ACTIVE" })).toBe("LIVE");
    expect(getTournamentAccessMode({ id: "t2", status: "COMPLETED" })).toBe(
      "READ_ONLY",
    );
  });

  it("persists explicit mode overrides via setTournamentAccessMode", () => {
    setTournamentAccessMode("t1", "READ_ONLY");
    expect(getTournamentAccessMode({ id: "t1", status: "ACTIVE" })).toBe(
      "READ_ONLY",
    );

    setTournamentAccessMode("t2", "LIVE");
    expect(getTournamentAccessMode({ id: "t2", status: "UPCOMING" })).toBe(
      "LIVE",
    );
  });

  it("partitions tournaments and identifies a single live tournament", () => {
    setTournamentAccessMode("t1", "LIVE");
    setTournamentAccessMode("t2", "READ_ONLY");

    const result = partitionTournamentsByMode([
      { id: "t1", status: "ACTIVE" },
      { id: "t2", status: "ACTIVE" },
      { id: "t3", status: "COMPLETED" },
    ]);

    expect(result.liveTournaments.map((t) => t.id)).toEqual(["t1"]);
    expect(result.readOnlyTournaments.map((t) => t.id)).toEqual(["t2", "t3"]);
    expect(result.singleLiveTournament?.id).toBe("t1");
  });
});
