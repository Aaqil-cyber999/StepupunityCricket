// ---------------------------------------------------------------------------
// Database seed - bootstraps the platform and adds a realistic demo dataset.
//
// This script keeps the required SUPER_ADMIN + system settings and then creates
// a small, idempotent tournament dataset so the admin and public site have
// meaningful data immediately in the live database.
// ---------------------------------------------------------------------------

import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";
import { DEFAULT_SETTINGS } from "@stepup/shared";
import { applyLiveScorecard, applyScorecard } from "../src/lib/scorecard.js";
import "../src/loadEnv.js";

const prisma = new PrismaClient();

const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

const playerSeeds = [
  { firstName: "Aaqil", lastName: "Hussain", playingRole: "BATTER", battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_MEDIUM" },
  { firstName: "Sameer", lastName: "Khan", playingRole: "ALL_ROUNDER", battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_OFF_BREAK" },
  { firstName: "Adil", lastName: "Rahman", playingRole: "BOWLER", battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_FAST" },
  { firstName: "Imran", lastName: "Shah", playingRole: "WICKET_KEEPER", battingStyle: "RIGHT_HAND", bowlingStyle: "NONE" },
  { firstName: "Junaid", lastName: "Ali", playingRole: "BATTER", battingStyle: "LEFT_HAND", bowlingStyle: "LEFT_ARM_ORTHODOX" },
  { firstName: "Nabil", lastName: "Farooq", playingRole: "ALL_ROUNDER", battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_MEDIUM" },
  { firstName: "Rayan", lastName: "Mansoor", playingRole: "BOWLER", battingStyle: "LEFT_HAND", bowlingStyle: "LEFT_ARM_FAST" },
  { firstName: "Haris", lastName: "Iqbal", playingRole: "BATTER", battingStyle: "RIGHT_HAND", bowlingStyle: "NONE" },
  { firstName: "Yasir", lastName: "Butt", playingRole: "BATTER", battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_MEDIUM" },
  { firstName: "Kamran", lastName: "Noor", playingRole: "WICKET_KEEPER", battingStyle: "RIGHT_HAND", bowlingStyle: "NONE" },
  { firstName: "Zubair", lastName: "Patel", playingRole: "BOWLER", battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_LEG_BREAK" },
  { firstName: "Farhan", lastName: "Sadiq", playingRole: "ALL_ROUNDER", battingStyle: "LEFT_HAND", bowlingStyle: "LEFT_ARM_MEDIUM" },
  { firstName: "Omar", lastName: "Malik", playingRole: "BATTER", battingStyle: "RIGHT_HAND", bowlingStyle: "NONE" },
  { firstName: "Abbas", lastName: "Qureshi", playingRole: "BOWLER", battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_FAST" },
  { firstName: "Tariq", lastName: "Wali", playingRole: "BATTER", battingStyle: "RIGHT_HAND", bowlingStyle: "RIGHT_ARM_OFF_BREAK" },
  { firstName: "Bilal", lastName: "Aziz", playingRole: "ALL_ROUNDER", battingStyle: "LEFT_HAND", bowlingStyle: "LEFT_ARM_MEDIUM" },
] as const;

// A full demo scorecard so the seeded leaderboards, player profiles, team
// history and tournament standings are populated on a fresh database.
const completedDraft = {
  playerOfMatch: "Aaqil Hussain",
  tossWinner: "Thunder Kings",
  tossDecision: "BAT",
  innings: [
    {
      team: "Thunder Kings",
      runs: 176,
      wickets: 7,
      overs: 20,
      batting: [
        { name: "Aaqil Hussain", dismissal: "CAUGHT", runs: 78, balls: 45, fours: 8, sixes: 4, bowler: "Rayan Mansoor", fielder: "Junaid Ali" },
        { name: "Sameer Khan", dismissal: "BOWLED", runs: 52, balls: 32, fours: 5, sixes: 2, bowler: "Nabil Farooq" },
        { name: "Imran Shah", dismissal: "STUMPED", runs: 21, balls: 16, fours: 2, sixes: 0, bowler: "Rayan Mansoor", fielder: "Haris Iqbal" },
        { name: "Adil Rahman", dismissal: "RUN_OUT", runs: 12, balls: 9, fours: 1, sixes: 0, fielder: "Nabil Farooq" },
        { name: "Usman Tariq", dismissal: "NOT_OUT", runs: 8, balls: 8, fours: 1, sixes: 0 },
        { name: "Hamza Sheikh", dismissal: "LBW", runs: 3, balls: 5, fours: 0, sixes: 0, bowler: "Rayan Mansoor" },
        { name: "Faisal Mahmood", dismissal: "CAUGHT", runs: 2, balls: 3, fours: 0, sixes: 0, bowler: "Nabil Farooq", fielder: "Haris Iqbal" },
        { name: "Bilal Aslam", dismissal: "BOWLED", runs: 0, balls: 1, fours: 0, sixes: 0, bowler: "Nabil Farooq" },
        { name: "Zeeshan Akram", dismissal: "NOT_OUT", runs: 0, balls: 1, fours: 0, sixes: 0 },
        { name: "Danish Latif", dismissal: "DID_NOT_BAT", runs: 0, balls: 0, fours: 0, sixes: 0 },
        { name: "Tariq Jameel", dismissal: "DID_NOT_BAT", runs: 0, balls: 0, fours: 0, sixes: 0 },
      ],
      bowling: [
        { name: "Rayan Mansoor", overs: 4, maidens: 0, runs: 30, wickets: 3 },
        { name: "Nabil Farooq", overs: 4, maidens: 0, runs: 34, wickets: 3 },
        { name: "Haris Iqbal", overs: 4, maidens: 0, runs: 38, wickets: 1 },
        { name: "Junaid Ali", overs: 4, maidens: 0, runs: 36, wickets: 0 },
        { name: "Waleed Anwar", overs: 4, maidens: 0, runs: 38, wickets: 0 },
      ],
    },
    {
      team: "Sky Blazers",
      runs: 162,
      wickets: 10,
      overs: 19.4,
      batting: [
        { name: "Junaid Ali", dismissal: "CAUGHT", runs: 64, balls: 40, fours: 6, sixes: 3, bowler: "Adil Rahman", fielder: "Aaqil Hussain" },
        { name: "Haris Iqbal", dismissal: "BOWLED", runs: 38, balls: 28, fours: 3, sixes: 1, bowler: "Adil Rahman" },
        { name: "Nabil Farooq", dismissal: "LBW", runs: 25, balls: 20, fours: 2, sixes: 1, bowler: "Sameer Khan" },
        { name: "Rayan Mansoor", dismissal: "CAUGHT", runs: 12, balls: 10, fours: 1, sixes: 0, bowler: "Imran Shah", fielder: "Sameer Khan" },
        { name: "Daniyal Sattar", dismissal: "RUN_OUT", runs: 11, balls: 8, fours: 1, sixes: 0, fielder: "Aaqil Hussain" },
        { name: "Sahil Yousuf", dismissal: "STUMPED", runs: 6, balls: 5, fours: 0, sixes: 0, bowler: "Sameer Khan", fielder: "Imran Shah" },
        { name: "Waleed Anwar", dismissal: "BOWLED", runs: 4, balls: 3, fours: 0, sixes: 0, bowler: "Adil Rahman" },
        { name: "Nadeem Saqib", dismissal: "CAUGHT", runs: 2, balls: 2, fours: 0, sixes: 0, bowler: "Sameer Khan", fielder: "Aaqil Hussain" },
        { name: "Kashif Raza", dismissal: "LBW", runs: 0, balls: 1, fours: 0, sixes: 0, bowler: "Adil Rahman" },
        { name: "Rizwan Bashir", dismissal: "BOWLED", runs: 0, balls: 1, fours: 0, sixes: 0, bowler: "Sameer Khan" },
        { name: "Fahad Qureshi", dismissal: "NOT_OUT", runs: 0, balls: 0, fours: 0, sixes: 0 },
      ],
      bowling: [
        { name: "Adil Rahman", overs: 4, maidens: 0, runs: 28, wickets: 4 },
        { name: "Sameer Khan", overs: 4, maidens: 0, runs: 30, wickets: 3 },
        { name: "Imran Shah", overs: 4, maidens: 0, runs: 32, wickets: 1 },
        { name: "Aaqil Hussain", overs: 4, maidens: 0, runs: 36, wickets: 1 },
        { name: "Usman Tariq", overs: 3.4, maidens: 0, runs: 36, wickets: 1 },
      ],
    },
  ],
};

const liveDraft = {
  innings: [
    {
      team: "Thunder Kings",
      runs: 148,
      wickets: 4,
      overs: "18.3",
      batting: [
        { name: "Aaqil Hussain", dismissal: "NOT_OUT", runs: 62, balls: 37, fours: 6, sixes: 3 },
        { name: "Sameer Khan", dismissal: "CAUGHT", runs: 28, balls: 21, fours: 4, sixes: 1, bowler: "Nabil Farooq", fielder: "Junaid Ali" },
      ],
      bowling: [
        { name: "Junaid Ali", overs: "4.0", maidens: 0, runs: 30, wickets: 1 },
        { name: "Nabil Farooq", overs: "4.0", maidens: 0, runs: 29, wickets: 2 },
      ],
    },
    {
      team: "Sky Blazers",
      runs: 136,
      wickets: 8,
      overs: "20.0",
      batting: [
        { name: "Junaid Ali", dismissal: "CAUGHT", runs: 41, balls: 25, fours: 5, sixes: 2, bowler: "Adil Rahman", fielder: "Aaqil Hussain" },
        { name: "Haris Iqbal", dismissal: "BOWLED", runs: 33, balls: 19, fours: 2, sixes: 2, bowler: "Sameer Khan" },
      ],
      bowling: [
        { name: "Adil Rahman", overs: "4.0", maidens: 0, runs: 26, wickets: 2 },
        { name: "Sameer Khan", overs: "4.0", maidens: 0, runs: 22, wickets: 2 },
      ],
    },
  ],
};

function toTitleCase(value: string) {
  return value.toLowerCase().replace(/(^|\s)([a-z])/g, (_match, prefix, letter) => `${prefix}${letter.toUpperCase()}`);
}

async function seedSuperAdmin() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@stepupunity.local").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? "StepUp!Admin2026";
  const name = process.env.SEED_ADMIN_NAME ?? "Platform Owner";
  const explicitPassword = Boolean(process.env.SEED_ADMIN_PASSWORD);

  if (process.env.NODE_ENV === "production" && !process.env.SEED_ADMIN_PASSWORD) {
    throw new Error(
      "SEED_ADMIN_PASSWORD must be set when seeding a production database.",
    );
  }

  const passwordHash = await hash(password, ARGON2_OPTIONS);

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      name,
      role: "SUPER_ADMIN",
      isActive: true,
      ...(explicitPassword ? { passwordHash, mustChangePassword: false } : {}),
    },
    create: {
      email,
      name,
      passwordHash,
      role: "SUPER_ADMIN",
      isActive: true,
      mustChangePassword: !explicitPassword,
    },
  });

  console.log(`✓ SUPER_ADMIN ready: ${user.email}`);
  if (!process.env.SEED_ADMIN_PASSWORD) {
    console.log(`  temporary password: ${password} (change on first login)`);
  }
  return user;
}

async function seedSettings(updatedById: string) {
  const entries = Object.entries(DEFAULT_SETTINGS);
  for (const [key, value] of entries) {
    await prisma.systemSetting.upsert({
      where: { key },
      update: {},
      create: { key, value: value as never, updatedById },
    });
  }
  console.log(`✓ ${entries.length} system settings present`);
}

async function ensurePlayer(player: (typeof playerSeeds)[number]) {
  const existing = await prisma.player.findFirst({
    where: {
      firstName: player.firstName,
      lastName: player.lastName,
      mergedIntoId: null,
    },
  });

  if (existing) {
    return existing;
  }

  return prisma.player.create({
    data: {
      firstName: player.firstName,
      lastName: player.lastName,
      displayName: toTitleCase(`${player.firstName} ${player.lastName}`),
      playingRole: player.playingRole,
      battingStyle: player.battingStyle,
      bowlingStyle: player.bowlingStyle,
      isActive: true,
    },
  });
}

async function ensureTournament(
  tournament: {
    name: string;
    status: "DRAFT" | "REGISTRATION_OPEN" | "TEAMS_PENDING" | "TEAMS_CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "POSTPONED" | "CANCELLED";
    startDate: Date;
    endDate?: Date;
    venue: string;
    oversPerInnings: number;
    playersPerSide: number;
  },
) {
  const slug = tournament.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "tournament";
  const existing = await prisma.tournament.findUnique({
    where: { slug },
  });

  if (existing) {
    return existing;
  }

  return prisma.tournament.create({
    data: {
      name: tournament.name,
      slug,
      status: tournament.status,
      startDate: tournament.startDate,
      endDate: tournament.endDate ?? null,
      venue: tournament.venue,
      oversPerInnings: tournament.oversPerInnings,
      playersPerSide: tournament.playersPerSide,
      maxSquadSize: tournament.playersPerSide + 4,
      pointsForWin: 2,
      pointsForTie: 1,
      pointsForNoResult: 0,
    },
  });
}

async function ensureRegistration(tournamentId: string, playerId: string) {
  await prisma.playerRegistration.upsert({
    where: {
      tournamentId_playerId: {
        tournamentId,
        playerId,
      },
    },
    update: {
      status: "REGISTERED",
    },
    create: {
      tournamentId,
      playerId,
      status: "REGISTERED",
    },
  });
}

async function ensureTeam(tournamentId: string, name: string, shortName: string, colorHex: string) {
  const existing = await prisma.team.findFirst({
    where: {
      tournamentId,
      name,
    },
  });

  if (existing) {
    return existing;
  }

  return prisma.team.create({
    data: {
      tournamentId,
      name,
      shortName,
      colorHex,
    },
  });
}

async function ensureTeamMembership(teamId: string, tournamentId: string, playerId: string) {
  await prisma.teamMembership.upsert({
    where: {
      teamId_playerId: {
        teamId,
        playerId,
      },
    },
    update: {
      leftAt: null,
      reason: null,
    },
    create: {
      teamId,
      tournamentId,
      playerId,
    },
  });
}

async function ensureGroup(tournamentId: string, name: string, sortOrder: number) {
  const existing = await prisma.tournamentGroup.findFirst({
    where: {
      tournamentId,
      name,
    },
  });

  if (existing) {
    return existing;
  }

  return prisma.tournamentGroup.create({
    data: {
      tournamentId,
      name,
      sortOrder,
    },
  });
}

async function ensureGroupMembership(groupId: string, teamId: string) {
  await prisma.groupTeam.upsert({
    where: {
      groupId_teamId: {
        groupId,
        teamId,
      },
    },
    update: {},
    create: {
      groupId,
      teamId,
    },
  });
}

async function ensureMatchPlayer(matchId: string, teamId: string, playerId: string) {
  await prisma.matchPlayer.upsert({
    where: {
      matchId_playerId: {
        matchId,
        playerId,
      },
    },
    update: {
      teamId,
      isCaptain: false,
      isWicketkeeper: false,
      didNotBat: false,
      isSubstitute: false,
    },
    create: {
      matchId,
      teamId,
      playerId,
    },
  });
}

async function ensureMatch(match: {
  tournamentId: string;
  teamAId: string;
  teamBId: string;
  groupId?: string | null;
  status: "SCHEDULED" | "LIVE" | "COMPLETED" | "ABANDONED" | "CANCELLED" | "NO_RESULT";
  stage?: "LEAGUE" | "ROUND_OF_16" | "QUARTER" | "SEMI" | "FINAL" | "OTHER";
  round?: number | null;
  scheduledAt: Date;
  venue: string;
  oversPerInnings?: number;
  playersPerSide?: number;
  resultType?: "WIN" | "TIE" | "NO_RESULT" | "ABANDONED" | "FORFEIT" | "SUPER_OVER" | null;
  winnerTeamId?: string | null;
  marginType?: "RUNS" | "WICKETS" | null;
  marginValue?: number | null;
  resultNote?: string | null;
  tossWonByTeamId?: string | null;
  tossDecision?: "BAT" | "BOWL" | null;
  draftData?: Record<string, unknown> | null;
  playerOfMatchId?: string | null;
}) {
  // Match on the stable fixture identity rather than the relative demo date.
  // Otherwise every seed run creates a duplicate fixture.
  const existing = await prisma.match.findFirst({
    where: {
      tournamentId: match.tournamentId,
      teamAId: match.teamAId,
      teamBId: match.teamBId,
      stage: match.stage ?? "LEAGUE",
      round: match.round ?? null,
    },
  });

  if (existing) {
    if (match.draftData || match.status || match.resultType || match.winnerTeamId || match.playerOfMatchId) {
      await prisma.match.update({
        where: { id: existing.id },
        data: {
          status: match.status,
          stage: match.stage ?? existing.stage,
          round: match.round ?? existing.round,
          scheduledAt: match.scheduledAt,
          venue: match.venue ?? existing.venue,
          oversPerInnings: match.oversPerInnings ?? existing.oversPerInnings,
          playersPerSide: match.playersPerSide ?? existing.playersPerSide,
          resultType: match.resultType ?? existing.resultType,
          winnerTeamId: match.winnerTeamId ?? existing.winnerTeamId,
          marginType: match.marginType ?? existing.marginType,
          marginValue: match.marginValue ?? existing.marginValue,
          resultNote: match.resultNote ?? existing.resultNote,
          tossWonByTeamId: match.tossWonByTeamId ?? existing.tossWonByTeamId,
          tossDecision: match.tossDecision ?? existing.tossDecision,
          draftData: match.draftData ?? existing.draftData,
          playerOfMatchId: match.playerOfMatchId ?? existing.playerOfMatchId,
        },
      });
    }
    return existing;
  }

  return prisma.match.create({
    data: {
      tournamentId: match.tournamentId,
      groupId: match.groupId ?? null,
      teamAId: match.teamAId,
      teamBId: match.teamBId,
      stage: match.stage ?? "LEAGUE",
      round: match.round ?? null,
      scheduledAt: match.scheduledAt,
      venue: match.venue,
      status: match.status,
      oversPerInnings: match.oversPerInnings ?? 20,
      playersPerSide: match.playersPerSide ?? 11,
      resultType: match.resultType ?? null,
      winnerTeamId: match.winnerTeamId ?? null,
      marginType: match.marginType ?? null,
      marginValue: match.marginValue ?? null,
      resultNote: match.resultNote ?? null,
      tossWonByTeamId: match.tossWonByTeamId ?? null,
      tossDecision: match.tossDecision ?? null,
      draftData: match.draftData ?? null,
      playerOfMatchId: match.playerOfMatchId ?? null,
    },
  });
}

async function ensureInnings(matchId: string, inningsNumber: number, battingTeamId: string, bowlingTeamId: string, runs: number, wickets: number, legalBalls: number) {
  await prisma.innings.upsert({
    where: {
      matchId_inningsNumber: {
        matchId,
        inningsNumber,
      },
    },
    update: {
      battingTeamId,
      bowlingTeamId,
      runs,
      wickets,
      legalBalls,
    },
    create: {
      matchId,
      inningsNumber,
      battingTeamId,
      bowlingTeamId,
      runs,
      wickets,
      legalBalls,
    },
  });
}

async function seedDemoData() {
  // Keep this sequential: the bundled local PostgreSQL can abort a burst of
  // simultaneous first connections on Windows, which masks the real error.
  const players = [];
  for (const player of playerSeeds) {
    players.push(await ensurePlayer(player));
  }

  const tournamentOne = await ensureTournament({
    name: "Step Up Premier League",
    status: "IN_PROGRESS",
    startDate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10),
    endDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 25),
    venue: "Harbour Grounds",
    oversPerInnings: 20,
    playersPerSide: 11,
  });

  const tournamentTwo = await ensureTournament({
    name: "City Cup 2026",
    status: "REGISTRATION_OPEN",
    startDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7),
    endDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 20),
    venue: "Central Oval",
    oversPerInnings: 20,
    playersPerSide: 11,
  });

  const teamOne = await ensureTeam(tournamentOne.id, "Thunder Kings", "TK", "#22c55e");
  const teamTwo = await ensureTeam(tournamentOne.id, "Sky Blazers", "SB", "#3b82f6");
  const teamThree = await ensureTeam(tournamentTwo.id, "Valley Strikers", "VS", "#f59e0b");
  const teamFour = await ensureTeam(tournamentTwo.id, "River Hawks", "RH", "#ef4444");

  const tournamentOnePlayers = players.slice(0, 8);
  const tournamentTwoPlayers = players.slice(8, 16);

  for (const player of tournamentOnePlayers) {
    await ensureRegistration(tournamentOne.id, player.id);
  }
  for (const player of tournamentTwoPlayers) {
    await ensureRegistration(tournamentTwo.id, player.id);
  }

  for (const player of tournamentOnePlayers.slice(0, 4)) {
    await ensureTeamMembership(teamOne.id, tournamentOne.id, player.id);
  }
  for (const player of tournamentOnePlayers.slice(4, 8)) {
    await ensureTeamMembership(teamTwo.id, tournamentOne.id, player.id);
  }
  for (const player of tournamentTwoPlayers.slice(0, 4)) {
    await ensureTeamMembership(teamThree.id, tournamentTwo.id, player.id);
  }
  for (const player of tournamentTwoPlayers.slice(4, 8)) {
    await ensureTeamMembership(teamFour.id, tournamentTwo.id, player.id);
  }

  const groupA = await ensureGroup(tournamentOne.id, "Group A", 1);
  const groupB = await ensureGroup(tournamentTwo.id, "Group B", 1);

  await ensureGroupMembership(groupA.id, teamOne.id);
  await ensureGroupMembership(groupA.id, teamTwo.id);
  await ensureGroupMembership(groupB.id, teamThree.id);
  await ensureGroupMembership(groupB.id, teamFour.id);

  const now = new Date();
  const liveMatch = await ensureMatch({
    tournamentId: tournamentOne.id,
    teamAId: teamOne.id,
    teamBId: teamTwo.id,
    groupId: groupA.id,
    status: "LIVE",
    stage: "LEAGUE",
    round: 1,
    scheduledAt: new Date(now.getTime() - 1000 * 60 * 45),
    venue: "Harbour Grounds",
    oversPerInnings: 20,
    playersPerSide: 11,
    draftData: liveDraft,
  });

  const completedMatch = await ensureMatch({
    tournamentId: tournamentOne.id,
    teamAId: teamOne.id,
    teamBId: teamTwo.id,
    groupId: groupA.id,
    status: "COMPLETED",
    stage: "LEAGUE",
    round: 2,
    scheduledAt: new Date(now.getTime() - 1000 * 60 * 60 * 24 * 2),
    venue: "Harbour Grounds",
    oversPerInnings: 20,
    playersPerSide: 11,
    resultType: "WIN",
    winnerTeamId: teamOne.id,
    marginType: "RUNS",
    marginValue: 14,
    resultNote: "Thunder Kings defended a strong total in a tense chase.",
    tossWonByTeamId: teamOne.id,
    tossDecision: "BAT",
    draftData: completedDraft,
  });

  for (const player of tournamentOnePlayers) {
    await ensureMatchPlayer(liveMatch.id, teamOne.id, player.id);
    await ensureMatchPlayer(liveMatch.id, teamTwo.id, players[4 + (tournamentOnePlayers.indexOf(player) % 4)]?.id ?? player.id);
  }

  for (const player of tournamentOnePlayers) {
    await ensureMatchPlayer(completedMatch.id, teamOne.id, player.id);
    await ensureMatchPlayer(completedMatch.id, teamTwo.id, players[4 + (tournamentOnePlayers.indexOf(player) % 4)]?.id ?? player.id);
  }

  await ensureInnings(liveMatch.id, 1, teamOne.id, teamTwo.id, 148, 4, 108);
  await ensureInnings(liveMatch.id, 2, teamTwo.id, teamOne.id, 136, 8, 120);
  await ensureInnings(completedMatch.id, 1, teamOne.id, teamTwo.id, 176, 7, 120);
  await ensureInnings(completedMatch.id, 2, teamTwo.id, teamOne.id, 162, 10, 118);

  // Materialise the same fact rows the scoring wizard writes. This keeps a
  // fresh seed consistent with the public pages: leaderboards, player careers
  // and team records all come from these scorecards.
  await applyLiveScorecard(liveMatch.id, liveDraft);
  await applyScorecard(completedMatch.id, completedDraft);

  const scheduledFixture = await ensureMatch({
    tournamentId: tournamentTwo.id,
    teamAId: teamThree.id,
    teamBId: teamFour.id,
    groupId: groupB.id,
    status: "SCHEDULED",
    stage: "LEAGUE",
    round: 1,
    scheduledAt: new Date(now.getTime() + 1000 * 60 * 60 * 24 * 3),
    venue: "Central Oval",
    oversPerInnings: 20,
    playersPerSide: 11,
  });

  for (const player of tournamentTwoPlayers.slice(0, 4)) {
    await ensureMatchPlayer(scheduledFixture.id, teamThree.id, player.id);
  }
  for (const player of tournamentTwoPlayers.slice(4, 8)) {
    await ensureMatchPlayer(scheduledFixture.id, teamFour.id, player.id);
  }

  console.log(`✓ seeded demo dataset: ${players.length} players, 2 tournaments, 4 teams, 3 fixtures`);
}

async function main() {
  const admin = await seedSuperAdmin();
  await seedSettings(admin.id);
  await seedDemoData();
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
