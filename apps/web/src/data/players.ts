// ---------------------------------------------------------------------------
// UI demo roster. One shared source so every player mention on the site links
// to the same profile and shows the same numbers. When the API is wired these
// records are replaced by /api/v1/players/:slug responses (stats derived from
// scorecard facts - never stored by hand).
// ---------------------------------------------------------------------------

export interface RecentPerformance {
  matchId: string;
  date: string;
  opponent: string;
  batting: string;
  bowling: string;
  result: string;
  playerOfMatch?: boolean;
}

export interface PlayerRecord {
  slug: string;
  name: string;
  team: string;
  teamShort: string;
  teamColor: string;
  role: "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER";
  battingStyle: string;
  bowlingStyle: string;
  age: number;
  bio: string;
  stats: {
    matches: number;
    innings: number;
    runs: number;
    highScore: string;
    average: number | null;
    strikeRate: number | null;
    fifties: number;
    hundreds: number;
    fours: number;
    sixes: number;
    bowlingInnings: number;
    overs: string;
    runsConceded: number;
    wickets: number;
    bestFigures: string;
    bowlingAverage: number | null;
    economy: number | null;
    bowlingStrikeRate: number | null;
    catches: number;
    stumpings: number;
    runOuts: number;
    playerOfMatch: number;
  };
  recent: RecentPerformance[];
}

export const players: PlayerRecord[] = [
  {
    slug: "rahul-sharma",
    name: "Rahul Sharma",
    team: "Warriors CC",
    teamShort: "WAR",
    teamColor: "#22c55e",
    role: "BATTER",
    battingStyle: "Right hand bat",
    bowlingStyle: "Does not bowl",
    age: 27,
    bio: "Opening batter and the tournament's leading run-scorer. Known for converting starts into big scores and pacing the chase.",
    stats: {
      matches: 6, innings: 6, runs: 456, highScore: "98*", average: 76.0, strikeRate: 145.2,
      fifties: 4, hundreds: 0, fours: 41, sixes: 18,
      bowlingInnings: 0, overs: "0.0", runsConceded: 0, wickets: 0, bestFigures: "-",
      bowlingAverage: null, economy: null, bowlingStrikeRate: null,
      catches: 3, stumpings: 0, runOuts: 1, playerOfMatch: 3,
    },
    recent: [
      { matchId: "11", date: "Oct 18, 2026", opponent: "Lions CC", batting: "64 (42)", bowling: "-", result: "Won by 24 runs", playerOfMatch: true },
      { matchId: "14", date: "Oct 24, 2026", opponent: "Eagles United", batting: "82* (51)", bowling: "-", result: "Won by 5 wickets", playerOfMatch: true },
      { matchId: "17", date: "Oct 28, 2026", opponent: "Titans FC", batting: "37 (29)", bowling: "-", result: "Lost by 3 wickets" },
    ],
  },
  {
    slug: "arjun-patel",
    name: "Arjun Patel",
    team: "Eagles United",
    teamShort: "EAG",
    teamColor: "#3b82f6",
    role: "ALL_ROUNDER",
    battingStyle: "Right hand bat",
    bowlingStyle: "Right arm off break",
    age: 29,
    bio: "Middle-order anchor and frontline spinner. Usually bowls in the powerplay and closes out games with the bat.",
    stats: {
      matches: 6, innings: 6, runs: 423, highScore: "104", average: 70.5, strikeRate: 138.7,
      fifties: 3, hundreds: 1, fours: 33, sixes: 21,
      bowlingInnings: 6, overs: "22.0", runsConceded: 172, wickets: 7, bestFigures: "2/18",
      bowlingAverage: 24.57, economy: 7.82, bowlingStrikeRate: 18.86,
      catches: 5, stumpings: 0, runOuts: 0, playerOfMatch: 2,
    },
    recent: [
      { matchId: "12", date: "Oct 19, 2026", opponent: "Strikers", batting: "58 (44)", bowling: "2/18", result: "Won by 6 wickets", playerOfMatch: true },
      { matchId: "14", date: "Oct 24, 2026", opponent: "Warriors CC", batting: "22 (18)", bowling: "1/31", result: "Lost by 5 wickets" },
      { matchId: "18", date: "Oct 30, 2026", opponent: "Phoenix XI", batting: "104 (61)", bowling: "0/24", result: "Won by 47 runs", playerOfMatch: true },
    ],
  },
  {
    slug: "vikram-singh",
    name: "Vikram Singh",
    team: "Titans FC",
    teamShort: "TIT",
    teamColor: "#a855f7",
    role: "BATTER",
    battingStyle: "Left hand bat",
    bowlingStyle: "Does not bowl",
    age: 25,
    bio: "Attacking left-hander at number three. Strong through the leg side and the side's best player of spin.",
    stats: {
      matches: 5, innings: 5, runs: 398, highScore: "91", average: 66.3, strikeRate: 142.1,
      fifties: 3, hundreds: 0, fours: 36, sixes: 15,
      bowlingInnings: 0, overs: "0.0", runsConceded: 0, wickets: 0, bestFigures: "-",
      bowlingAverage: null, economy: null, bowlingStrikeRate: null,
      catches: 2, stumpings: 0, runOuts: 0, playerOfMatch: 1,
    },
    recent: [
      { matchId: "13", date: "Oct 22, 2026", opponent: "Phoenix XI", batting: "91 (58)", bowling: "-", result: "Won by 31 runs", playerOfMatch: true },
      { matchId: "17", date: "Oct 28, 2026", opponent: "Warriors CC", batting: "44 (35)", bowling: "-", result: "Won by 3 wickets" },
    ],
  },
  {
    slug: "karan-mehta",
    name: "Karan Mehta",
    team: "Strikers",
    teamShort: "STR",
    teamColor: "#f59e0b",
    role: "WICKET_KEEPER",
    battingStyle: "Right hand bat",
    bowlingStyle: "Does not bowl",
    age: 26,
    bio: "Wicketkeeper and finisher. Excellent against pace behind the stumps, and one of the quickest runners between the wickets.",
    stats: {
      matches: 6, innings: 6, runs: 367, highScore: "77", average: 61.2, strikeRate: 135.4,
      fifties: 2, hundreds: 0, fours: 28, sixes: 12,
      bowlingInnings: 0, overs: "0.0", runsConceded: 0, wickets: 0, bestFigures: "-",
      bowlingAverage: null, economy: null, bowlingStrikeRate: null,
      catches: 4, stumpings: 6, runOuts: 2, playerOfMatch: 1,
    },
    recent: [
      { matchId: "12", date: "Oct 19, 2026", opponent: "Eagles United", batting: "41 (30)", bowling: "2 catches", result: "Lost by 6 wickets" },
      { matchId: "11", date: "Oct 18, 2026", opponent: "Lions CC", batting: "32 (28)", bowling: "1 stumping", result: "Won by 24 runs" },
    ],
  },
  {
    slug: "rohit-kumar",
    name: "Rohit Kumar",
    team: "Lions CC",
    teamShort: "LIO",
    teamColor: "#ef4444",
    role: "BATTER",
    battingStyle: "Right hand bat",
    bowlingStyle: "Does not bowl",
    age: 31,
    bio: "Experienced top-order batter who anchors the innings and plays the spin bowlers late.",
    stats: {
      matches: 6, innings: 6, runs: 342, highScore: "72", average: 57.0, strikeRate: 129.8,
      fifties: 2, hundreds: 0, fours: 30, sixes: 8,
      bowlingInnings: 0, overs: "0.0", runsConceded: 0, wickets: 0, bestFigures: "-",
      bowlingAverage: null, economy: null, bowlingStrikeRate: null,
      catches: 1, stumpings: 0, runOuts: 1, playerOfMatch: 0,
    },
    recent: [
      { matchId: "11", date: "Oct 18, 2026", opponent: "Warriors CC", batting: "72 (55)", bowling: "-", result: "Lost by 24 runs" },
      { matchId: "15", date: "Oct 25, 2026", opponent: "Phoenix XI", batting: "29 (24)", bowling: "-", result: "Won by 4 wickets" },
    ],
  },
  {
    slug: "sanjay-verma",
    name: "Sanjay Verma",
    team: "Eagles United",
    teamShort: "EAG",
    teamColor: "#3b82f6",
    role: "BOWLER",
    battingStyle: "Right hand bat",
    bowlingStyle: "Right arm fast",
    age: 28,
    bio: "Opening bowler and the competition's leading wicket-taker. Bowls a heavy ball and attacks the stumps.",
    stats: {
      matches: 6, innings: 4, runs: 48, highScore: "21", average: 12.0, strikeRate: 88.9,
      fifties: 0, hundreds: 0, fours: 3, sixes: 1,
      bowlingInnings: 6, overs: "23.2", runsConceded: 158, wickets: 18, bestFigures: "4/22",
      bowlingAverage: 8.78, economy: 6.77, bowlingStrikeRate: 7.78,
      catches: 1, stumpings: 0, runOuts: 0, playerOfMatch: 3,
    },
    recent: [
      { matchId: "12", date: "Oct 19, 2026", opponent: "Strikers", batting: "8* (4)", bowling: "4/22", result: "Won by 6 wickets", playerOfMatch: true },
      { matchId: "14", date: "Oct 24, 2026", opponent: "Warriors CC", batting: "2 (3)", bowling: "2/34", result: "Lost by 5 wickets" },
      { matchId: "18", date: "Oct 30, 2026", opponent: "Phoenix XI", batting: "-", bowling: "3/19", result: "Won by 47 runs", playerOfMatch: true },
    ],
  },
  {
    slug: "amit-reddy",
    name: "Amit Reddy",
    team: "Warriors CC",
    teamShort: "WAR",
    teamColor: "#22c55e",
    role: "BOWLER",
    battingStyle: "Left hand bat",
    bowlingStyle: "Left arm fast",
    age: 24,
    bio: "Left-arm quick who takes the new ball. Swings it back into the right-hander and bowls the death overs.",
    stats: {
      matches: 6, innings: 3, runs: 31, highScore: "14", average: 10.3, strikeRate: 96.8,
      fifties: 0, hundreds: 0, fours: 2, sixes: 0,
      bowlingInnings: 6, overs: "22.4", runsConceded: 166, wickets: 16, bestFigures: "4/28",
      bowlingAverage: 10.38, economy: 7.32, bowlingStrikeRate: 8.5,
      catches: 2, stumpings: 0, runOuts: 1, playerOfMatch: 2,
    },
    recent: [
      { matchId: "11", date: "Oct 18, 2026", opponent: "Lions CC", batting: "18* (9)", bowling: "3/26", result: "Won by 24 runs", playerOfMatch: true },
      { matchId: "17", date: "Oct 28, 2026", opponent: "Titans FC", batting: "-", bowling: "2/29", result: "Lost by 3 wickets" },
    ],
  },
  {
    slug: "deepak-joshi",
    name: "Deepak Joshi",
    team: "Titans FC",
    teamShort: "TIT",
    teamColor: "#a855f7",
    role: "BOWLER",
    battingStyle: "Right hand bat",
    bowlingStyle: "Right arm leg break",
    age: 30,
    bio: "Leg-spinner who bowls through the middle overs. Uses drift and the googly to beat the outside edge.",
    stats: {
      matches: 5, innings: 3, runs: 22, highScore: "11", average: 7.3, strikeRate: 81.5,
      fifties: 0, hundreds: 0, fours: 1, sixes: 0,
      bowlingInnings: 5, overs: "19.0", runsConceded: 141, wickets: 15, bestFigures: "3/19",
      bowlingAverage: 9.4, economy: 7.42, bowlingStrikeRate: 7.6,
      catches: 3, stumpings: 0, runOuts: 0, playerOfMatch: 2,
    },
    recent: [
      { matchId: "13", date: "Oct 22, 2026", opponent: "Phoenix XI", batting: "11 (7)", bowling: "3/19", result: "Won by 31 runs", playerOfMatch: true },
      { matchId: "17", date: "Oct 28, 2026", opponent: "Warriors CC", batting: "-", bowling: "2/27", result: "Won by 3 wickets" },
    ],
  },
  {
    slug: "manish-gupta",
    name: "Manish Gupta",
    team: "Phoenix XI",
    teamShort: "PHX",
    teamColor: "#06b6d4",
    role: "ALL_ROUNDER",
    battingStyle: "Right hand bat",
    bowlingStyle: "Left arm orthodox",
    age: 27,
    bio: "Left-arm spinner and lower-order hitter. Often the difference in tight games with bat or ball.",
    stats: {
      matches: 6, innings: 5, runs: 210, highScore: "46", average: 35.0, strikeRate: 121.4,
      fifties: 0, hundreds: 0, fours: 15, sixes: 7,
      bowlingInnings: 6, overs: "21.5", runsConceded: 164, wickets: 14, bestFigures: "3/24",
      bowlingAverage: 11.71, economy: 7.51, bowlingStrikeRate: 9.36,
      catches: 4, stumpings: 0, runOuts: 1, playerOfMatch: 1,
    },
    recent: [
      { matchId: "13", date: "Oct 22, 2026", opponent: "Titans FC", batting: "46 (33)", bowling: "2/24", result: "Lost by 31 runs" },
      { matchId: "15", date: "Oct 25, 2026", opponent: "Lions CC", batting: "17 (12)", bowling: "3/24", result: "Lost by 4 wickets" },
    ],
  },
  {
    slug: "rajesh-nair",
    name: "Rajesh Nair",
    team: "Strikers",
    teamShort: "STR",
    teamColor: "#f59e0b",
    role: "BOWLER",
    battingStyle: "Right hand bat",
    bowlingStyle: "Right arm medium",
    age: 32,
    bio: "Veteran seam bowler who relies on accuracy and changes of pace, especially at the death.",
    stats: {
      matches: 6, innings: 2, runs: 18, highScore: "9", average: 9.0, strikeRate: 75.0,
      fifties: 0, hundreds: 0, fours: 1, sixes: 0,
      bowlingInnings: 6, overs: "23.0", runsConceded: 182, wickets: 13, bestFigures: "3/26",
      bowlingAverage: 14.0, economy: 7.91, bowlingStrikeRate: 10.62,
      catches: 1, stumpings: 0, runOuts: 0, playerOfMatch: 0,
    },
    recent: [
      { matchId: "12", date: "Oct 19, 2026", opponent: "Eagles United", batting: "-", bowling: "1/31", result: "Lost by 6 wickets" },
      { matchId: "11", date: "Oct 18, 2026", opponent: "Lions CC", batting: "9* (6)", bowling: "2/28", result: "Won by 24 runs" },
    ],
  },
];

const byName = new Map(players.map((p) => [p.name.toLowerCase(), p]));
const bySlug = new Map(players.map((p) => [p.slug, p]));

export function findPlayerBySlug(slug: string | undefined): PlayerRecord | undefined {
  return slug ? bySlug.get(slug) : undefined;
}

/** Resolve a display name to its profile slug (undefined for unknown names). */
export function findPlayerByName(name: string): PlayerRecord | undefined {
  return byName.get(name.trim().toLowerCase());
}

export const roleLabels: Record<PlayerRecord["role"], string> = {
  BATTER: "Batter",
  BOWLER: "Bowler",
  ALL_ROUNDER: "All-rounder",
  WICKET_KEEPER: "Wicketkeeper",
};

export function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}
