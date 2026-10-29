import { describe, expect, it } from "vitest";
import {
  buildFirstRound,
  knockoutSeedOrder,
  knockoutStages,
  pairKnockoutWinners,
  selectQualifiers,
  type GroupStandingGroup,
} from "../playoffs";

const group = (
  groupName: string,
  teams: Array<[string, number, number]>,
): GroupStandingGroup => ({
  groupId: `group-${groupName}`,
  groupName,
  teams: teams.map(([teamName, points, wins]) => ({
    teamId: `team-${teamName}`,
    teamName,
    points,
    wins,
    nrr: 0,
  })),
});

describe("knockout stages", () => {
  it("maps every bracket size to its rounds", () => {
    expect(knockoutStages(0)).toEqual([]);
    expect(knockoutStages(2)).toEqual(["FINAL"]);
    expect(knockoutStages(4)).toEqual(["SEMI", "FINAL"]);
    expect(knockoutStages(8)).toEqual(["QUARTER", "SEMI", "FINAL"]);
    expect(knockoutStages(16)).toEqual([
      "ROUND_OF_16",
      "QUARTER",
      "SEMI",
      "FINAL",
    ]);
  });
});

describe("knockout seed order", () => {
  it("uses the standard bracket layout", () => {
    expect(knockoutSeedOrder(2)).toEqual([1, 2]);
    expect(knockoutSeedOrder(4)).toEqual([1, 4, 2, 3]);
    expect(knockoutSeedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });

  it("rejects sizes that are not powers of two", () => {
    expect(knockoutStages(3)).toEqual([]);
    expect(knockoutSeedOrder(3)).toEqual([]);
  });
});

describe("qualifiers", () => {
  const groups = [
    group("Group A", [
      ["A1", 6, 3],
      ["A2", 4, 2],
      ["A3", 2, 1],
    ]),
    group("Group B", [
      ["B1", 6, 3],
      ["B2", 4, 2],
      ["B3", 2, 1],
    ]),
  ];

  it("ranks all group winners before runners-up", () => {
    const qualifiers = selectQualifiers(groups, 4);
    expect(qualifiers.map((team) => team.teamId)).toEqual([
      "team-A1",
      "team-B1",
      "team-A2",
      "team-B2",
    ]);
    expect(qualifiers.map((team) => team.position)).toEqual([1, 1, 2, 2]);
  });

  it("fills a larger bracket from lower group positions", () => {
    const qualifiers = selectQualifiers(groups, 6);
    expect(qualifiers).toHaveLength(6);
    expect(qualifiers.map((team) => team.position)).toEqual([1, 1, 2, 2, 3, 3]);
  });

  it("uses points, wins and run rate inside a position tier", () => {
    const uneven = [
      group("Group A", [
        ["A1", 6, 3],
        ["A2", 4, 2],
      ]),
      group("Group B", [
        ["B1", 6, 2],
        ["B2", 4, 2],
      ]),
    ];
    const qualifiers = selectQualifiers(uneven, 2);
    expect(qualifiers.map((team) => team.teamId)).toEqual([
      "team-A1",
      "team-B1",
    ]);
  });
});

describe("first knockout round", () => {
  const groups = [
    group("Group A", [
      ["A1", 6, 3],
      ["A2", 4, 2],
    ]),
    group("Group B", [
      ["B1", 6, 3],
      ["B2", 4, 2],
    ]),
  ];

  it("pairs group winners with runners-up from the other group", () => {
    const qualifiers = selectQualifiers(groups, 4);
    const pairs = buildFirstRound(qualifiers, 4);
    expect(pairs).toHaveLength(2);

    const groupsInMatch = pairs.map((pair) =>
      [pair.teamA.groupName, pair.teamB.groupName].sort().join(" v "),
    );
    expect(groupsInMatch).toEqual(["Group A v Group B", "Group A v Group B"]);

    const positions = pairs.map((pair) =>
      [pair.teamA.position, pair.teamB.position].sort().join("-"),
    );
    expect(positions).toEqual(["1-2", "1-2"]);
  });

  it("returns no draw until enough teams qualify", () => {
    const qualifiers = selectQualifiers(groups, 4);
    expect(buildFirstRound(qualifiers, 8)).toEqual([]);
  });

  it("swaps away a same-group first-round match", () => {
    const fourGroups = [
      group("Group A", [
        ["A1", 6, 3],
        ["A2", 4, 1],
      ]),
      group("Group B", [
        ["B1", 6, 3],
        ["B2", 4, 1],
      ]),
      group("Group C", [
        ["C1", 6, 3],
        ["C2", 4, 1],
      ]),
      group("Group D", [
        ["D1", 6, 3],
        ["D2", 4, 2],
      ]),
    ];

    const qualifiers = selectQualifiers(fourGroups, 8);
    const pairs = buildFirstRound(qualifiers, 8);
    expect(pairs).toHaveLength(4);
    for (const pair of pairs) {
      expect(pair.teamA.groupId).not.toBe(pair.teamB.groupId);
    }
  });
});

describe("next knockout round", () => {
  it("pairs adjacent bracket winners", () => {
    expect(
      pairKnockoutWinners([
        { bracketSlot: 1, winnerTeamId: "team-D" },
        { bracketSlot: 0, winnerTeamId: "team-A" },
        { bracketSlot: 3, winnerTeamId: "team-C" },
        { bracketSlot: 2, winnerTeamId: "team-B" },
      ]),
    ).toEqual([
      { slot: 0, teamAId: "team-A", teamBId: "team-D" },
      { slot: 1, teamAId: "team-B", teamBId: "team-C" },
    ]);
  });

  it("waits for every winner", () => {
    expect(
      pairKnockoutWinners([
        { bracketSlot: 0, winnerTeamId: null },
        { bracketSlot: 1, winnerTeamId: "team-B" },
      ]),
    ).toEqual([]);
  });

  it("ignores matches without a bracket slot and odd rounds", () => {
    expect(
      pairKnockoutWinners([{ bracketSlot: null, winnerTeamId: "team-A" }]),
    ).toEqual([]);
    expect(
      pairKnockoutWinners([
        { bracketSlot: 0, winnerTeamId: "team-A" },
        { bracketSlot: 1, winnerTeamId: "team-B" },
        { bracketSlot: 2, winnerTeamId: "team-C" },
      ]),
    ).toEqual([]);
  });
});
