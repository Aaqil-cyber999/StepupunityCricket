// ---------------------------------------------------------------------------
// UI demo roster. One shared source so every player mention on the site links
// to the same profile and shows the same numbers.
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

export interface TournamentPerformance {
  tournamentSlug: string;
  tournamentName: string;
  season: string;
  team: string;
  matches: number;
  runs: number;
  wickets: number;
  highScore: string;
  bestFigures: string;
  performances: RecentPerformance[];
}

export interface PlayerRecord {
  playerId: string; // Permanent Unique Player ID e.g. "STU001"
  slug: string;
  name: string;
  contactNumber?: string; // Private - never exposed publicly
  team: string;
  teamShort: string;
  teamColor: string;
  role: "BATTER" | "BOWLER" | "ALL_ROUNDER" | "WICKET_KEEPER";
  battingStyle: string;
  bowlingStyle: string;
  age: number;
  bio: string;
  photoUrl?: string;
  stats: {
    tournamentsCount?: number;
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
  tournamentHistory?: TournamentPerformance[];
}

export const players: PlayerRecord[] = [
  {
    playerId: "STU001",
    slug: "rahul-sharma",
    name: "Rahul Sharma",
    contactNumber: "+91 98765 11001",
    team: "Warriors CC",
    teamShort: "WAR",
    teamColor: "#22c55e",
    role: "BATTER",
    battingStyle: "Right hand bat",
    bowlingStyle: "Does not bowl",
    age: 27,
    bio: "Opening batter and the tournament's leading run-scorer. Known for converting starts into big scores and pacing the chase.",
    stats: {
      tournamentsCount: 3,
      matches: 18, innings: 18, runs: 894, highScore: "98*", average: 59.6, strikeRate: 142.5,
      fifties: 7, hundreds: 0, fours: 82, sixes: 34,
      bowlingInnings: 0, overs: "0.0", runsConceded: 0, wickets: 0, bestFigures: "-",
      bowlingAverage: null, economy: null, bowlingStrikeRate: null,
      catches: 8, stumpings: 0, runOuts: 2, playerOfMatch: 5,
    },
    recent: [
      { matchId: "11", date: "Oct 18, 2026", opponent: "Lions CC", batting: "64 (42)", bowling: "-", result: "Won by 24 runs", playerOfMatch: true },
      { matchId: "14", date: "Oct 24, 2026", opponent: "Eagles United", batting: "82* (51)", bowling: "-", result: "Won by 5 wickets", playerOfMatch: true },
      { matchId: "17", date: "Oct 28, 2026", opponent: "Titans FC", batting: "37 (29)", bowling: "-", result: "Lost by 3 wickets" },
    ],
    tournamentHistory: [
      {
        tournamentSlug: "summer-league-2026",
        tournamentName: "Step Up Unity Summer League 2026",
        season: "2026",
        team: "Warriors CC",
        matches: 6, runs: 456, wickets: 0, highScore: "98*", bestFigures: "-",
        performances: [
          { matchId: "11", date: "Oct 18, 2026", opponent: "Lions CC", batting: "64 (42)", bowling: "-", result: "Won by 24 runs", playerOfMatch: true },
          { matchId: "14", date: "Oct 24, 2026", opponent: "Eagles United", batting: "82* (51)", bowling: "-", result: "Won by 5 wickets", playerOfMatch: true },
          { matchId: "17", date: "Oct 28, 2026", opponent: "Titans FC", batting: "37 (29)", bowling: "-", result: "Lost by 3 wickets" },
        ],
      },
      {
        tournamentSlug: "winter-t20-2025",
        tournamentName: "Winter T20 Championship 2025",
        season: "2025",
        team: "Warriors CC",
        matches: 7, runs: 268, wickets: 0, highScore: "74", bestFigures: "-",
        performances: [
          { matchId: "w1", date: "Dec 12, 2025", opponent: "Titans FC", batting: "74 (48)", bowling: "-", result: "Won by 15 runs", playerOfMatch: true },
          { matchId: "w2", date: "Dec 18, 2025", opponent: "Strikers", batting: "45 (32)", bowling: "-", result: "Won by 4 wickets" },
        ],
      },
      {
        tournamentSlug: "unity-cup-2025",
        tournamentName: "Unity Cup 2025",
        season: "2025",
        team: "Warriors CC",
        matches: 5, runs: 170, wickets: 0, highScore: "52", bestFigures: "-",
        performances: [
          { matchId: "u1", date: "Apr 10, 2025", opponent: "Eagles United", batting: "52 (36)", bowling: "-", result: "Lost by 6 runs" },
        ],
      },
    ],
  },
  {
    playerId: "STU002",
    slug: "arjun-patel",
    name: "Arjun Patel",
    contactNumber: "+91 98765 11002",
    team: "Eagles United",
    teamShort: "EAG",
    teamColor: "#3b82f6",
    role: "ALL_ROUNDER",
    battingStyle: "Right hand bat",
    bowlingStyle: "Right arm off break",
    age: 29,
    bio: "Middle-order anchor and frontline spinner. Usually bowls in the powerplay and closes out games with the bat.",
    stats: {
      tournamentsCount: 3,
      matches: 17, innings: 16, runs: 785, highScore: "104", average: 56.1, strikeRate: 136.2,
      fifties: 5, hundreds: 1, fours: 62, sixes: 38,
      bowlingInnings: 17, overs: "61.0", runsConceded: 468, wickets: 22, bestFigures: "3/15",
      bowlingAverage: 21.27, economy: 7.67, bowlingStrikeRate: 16.63,
      catches: 12, stumpings: 0, runOuts: 1, playerOfMatch: 4,
    },
    recent: [
      { matchId: "12", date: "Oct 19, 2026", opponent: "Strikers", batting: "58 (44)", bowling: "2/18", result: "Won by 6 wickets", playerOfMatch: true },
      { matchId: "14", date: "Oct 24, 2026", opponent: "Warriors CC", batting: "22 (18)", bowling: "1/31", result: "Lost by 5 wickets" },
      { matchId: "18", date: "Oct 30, 2026", opponent: "Phoenix XI", batting: "104 (61)", bowling: "0/24", result: "Won by 47 runs", playerOfMatch: true },
    ],
    tournamentHistory: [
      {
        tournamentSlug: "summer-league-2026",
        tournamentName: "Step Up Unity Summer League 2026",
        season: "2026",
        team: "Eagles United",
        matches: 6, runs: 423, wickets: 7, highScore: "104", bestFigures: "2/18",
        performances: [
          { matchId: "12", date: "Oct 19, 2026", opponent: "Strikers", batting: "58 (44)", bowling: "2/18", result: "Won by 6 wickets", playerOfMatch: true },
          { matchId: "14", date: "Oct 24, 2026", opponent: "Warriors CC", batting: "22 (18)", bowling: "1/31", result: "Lost by 5 wickets" },
          { matchId: "18", date: "Oct 30, 2026", opponent: "Phoenix XI", batting: "104 (61)", bowling: "0/24", result: "Won by 47 runs", playerOfMatch: true },
        ],
      },
      {
        tournamentSlug: "unity-cup-2025",
        tournamentName: "Unity Cup 2025",
        season: "2025",
        team: "Eagles United",
        matches: 6, runs: 242, wickets: 9, highScore: "68", bestFigures: "3/15",
        performances: [
          { matchId: "u2", date: "Apr 15, 2025", opponent: "Warriors CC", batting: "48 (30)", bowling: "3/15", result: "Won by 12 runs", playerOfMatch: true },
        ],
      },
    ],
  },
  {
    playerId: "STU003",
    slug: "vikram-singh",
    name: "Vikram Singh",
    contactNumber: "+91 98765 11003",
    team: "Titans FC",
    teamShort: "TIT",
    teamColor: "#a855f7",
    role: "BATTER",
    battingStyle: "Left hand bat",
    bowlingStyle: "Does not bowl",
    age: 25,
    bio: "Attacking left-hander at number three. Strong through the leg side and the side's best player of spin.",
    stats: {
      tournamentsCount: 2,
      matches: 12, innings: 12, runs: 712, highScore: "91", average: 59.3, strikeRate: 140.5,
      fifties: 5, hundreds: 0, fours: 64, sixes: 29,
      bowlingInnings: 0, overs: "0.0", runsConceded: 0, wickets: 0, bestFigures: "-",
      bowlingAverage: null, economy: null, bowlingStrikeRate: null,
      catches: 5, stumpings: 0, runOuts: 1, playerOfMatch: 2,
    },
    recent: [
      { matchId: "13", date: "Oct 22, 2026", opponent: "Phoenix XI", batting: "91 (58)", bowling: "-", result: "Won by 31 runs", playerOfMatch: true },
      { matchId: "17", date: "Oct 28, 2026", opponent: "Warriors CC", batting: "44 (35)", bowling: "-", result: "Won by 3 wickets" },
    ],
    tournamentHistory: [
      {
        tournamentSlug: "summer-league-2026",
        tournamentName: "Step Up Unity Summer League 2026",
        season: "2026",
        team: "Titans FC",
        matches: 5, runs: 398, wickets: 0, highScore: "91", bestFigures: "-",
        performances: [
          { matchId: "13", date: "Oct 22, 2026", opponent: "Phoenix XI", batting: "91 (58)", bowling: "-", result: "Won by 31 runs", playerOfMatch: true },
          { matchId: "17", date: "Oct 28, 2026", opponent: "Warriors CC", batting: "44 (35)", bowling: "-", result: "Won by 3 wickets" },
        ],
      },
      {
        tournamentSlug: "winter-t20-2025",
        tournamentName: "Winter T20 Championship 2025",
        season: "2025",
        team: "Titans FC",
        matches: 7, runs: 314, wickets: 0, highScore: "82", bestFigures: "-",
        performances: [
          { matchId: "w3", date: "Dec 20, 2025", opponent: "Lions CC", batting: "82 (50)", bowling: "-", result: "Won by 5 wickets", playerOfMatch: true },
        ],
      },
    ],
  },
  {
    playerId: "STU004",
    slug: "karan-mehta",
    name: "Karan Mehta",
    contactNumber: "+91 98765 11004",
    team: "Strikers",
    teamShort: "STR",
    teamColor: "#f59e0b",
    role: "WICKET_KEEPER",
    battingStyle: "Right hand bat",
    bowlingStyle: "Does not bowl",
    age: 26,
    bio: "Wicketkeeper and finisher. Excellent against pace behind the stumps, and one of the quickest runners between the wickets.",
    stats: {
      tournamentsCount: 2,
      matches: 13, innings: 13, runs: 645, highScore: "77", average: 53.75, strikeRate: 133.8,
      fifties: 4, hundreds: 0, fours: 51, sixes: 22,
      bowlingInnings: 0, overs: "0.0", runsConceded: 0, wickets: 0, bestFigures: "-",
      bowlingAverage: null, economy: null, bowlingStrikeRate: null,
      catches: 10, stumpings: 11, runOuts: 4, playerOfMatch: 2,
    },
    recent: [
      { matchId: "12", date: "Oct 19, 2026", opponent: "Eagles United", batting: "41 (30)", bowling: "2 catches", result: "Lost by 6 wickets" },
      { matchId: "11", date: "Oct 18, 2026", opponent: "Lions CC", batting: "32 (28)", bowling: "1 stumping", result: "Won by 24 runs" },
    ],
    tournamentHistory: [
      {
        tournamentSlug: "summer-league-2026",
        tournamentName: "Step Up Unity Summer League 2026",
        season: "2026",
        team: "Strikers",
        matches: 6, runs: 367, wickets: 0, highScore: "77", bestFigures: "-",
        performances: [
          { matchId: "12", date: "Oct 19, 2026", opponent: "Eagles United", batting: "41 (30)", bowling: "2 catches", result: "Lost by 6 wickets" },
          { matchId: "11", date: "Oct 18, 2026", opponent: "Lions CC", batting: "32 (28)", bowling: "1 stumping", result: "Won by 24 runs" },
        ],
      },
    ],
  },
  {
    playerId: "STU005",
    slug: "rohit-kumar",
    name: "Rohit Kumar",
    contactNumber: "+91 98765 11005",
    team: "Lions CC",
    teamShort: "LIO",
    teamColor: "#ef4444",
    role: "BATTER",
    battingStyle: "Right hand bat",
    bowlingStyle: "Does not bowl",
    age: 31,
    bio: "Experienced top-order batter who anchors the innings and plays the spin bowlers late.",
    stats: {
      tournamentsCount: 2,
      matches: 14, innings: 14, runs: 620, highScore: "72", average: 47.6, strikeRate: 127.3,
      fifties: 4, hundreds: 0, fours: 54, sixes: 15,
      bowlingInnings: 0, overs: "0.0", runsConceded: 0, wickets: 0, bestFigures: "-",
      bowlingAverage: null, economy: null, bowlingStrikeRate: null,
      catches: 4, stumpings: 0, runOuts: 1, playerOfMatch: 1,
    },
    recent: [
      { matchId: "11", date: "Oct 18, 2026", opponent: "Warriors CC", batting: "72 (55)", bowling: "-", result: "Lost by 24 runs" },
      { matchId: "15", date: "Oct 25, 2026", opponent: "Phoenix XI", batting: "29 (24)", bowling: "-", result: "Won by 4 wickets" },
    ],
    tournamentHistory: [
      {
        tournamentSlug: "summer-league-2026",
        tournamentName: "Step Up Unity Summer League 2026",
        season: "2026",
        team: "Lions CC",
        matches: 6, runs: 342, wickets: 0, highScore: "72", bestFigures: "-",
        performances: [
          { matchId: "11", date: "Oct 18, 2026", opponent: "Warriors CC", batting: "72 (55)", bowling: "-", result: "Lost by 24 runs" },
          { matchId: "15", date: "Oct 25, 2026", opponent: "Phoenix XI", batting: "29 (24)", bowling: "-", result: "Won by 4 wickets" },
        ],
      },
    ],
  },
  {
    playerId: "STU006",
    slug: "sanjay-verma",
    name: "Sanjay Verma",
    contactNumber: "+91 98765 11006",
    team: "Eagles United",
    teamShort: "EAG",
    teamColor: "#3b82f6",
    role: "BOWLER",
    battingStyle: "Right hand bat",
    bowlingStyle: "Right arm fast",
    age: 28,
    bio: "Opening bowler and the competition's leading wicket-taker. Bowls a heavy ball and attacks the stumps.",
    stats: {
      tournamentsCount: 2,
      matches: 13, innings: 8, runs: 85, highScore: "21", average: 12.1, strikeRate: 91.4,
      fifties: 0, hundreds: 0, fours: 6, sixes: 2,
      bowlingInnings: 13, overs: "49.2", runsConceded: 334, wickets: 34, bestFigures: "4/22",
      bowlingAverage: 9.82, economy: 6.77, bowlingStrikeRate: 8.7,
      catches: 3, stumpings: 0, runOuts: 0, playerOfMatch: 4,
    },
    recent: [
      { matchId: "12", date: "Oct 19, 2026", opponent: "Strikers", batting: "8* (4)", bowling: "4/22", result: "Won by 6 wickets", playerOfMatch: true },
      { matchId: "14", date: "Oct 24, 2026", opponent: "Warriors CC", batting: "2 (3)", bowling: "2/34", result: "Lost by 5 wickets" },
      { matchId: "18", date: "Oct 30, 2026", opponent: "Phoenix XI", batting: "-", bowling: "3/19", result: "Won by 47 runs", playerOfMatch: true },
    ],
    tournamentHistory: [
      {
        tournamentSlug: "summer-league-2026",
        tournamentName: "Step Up Unity Summer League 2026",
        season: "2026",
        team: "Eagles United",
        matches: 6, runs: 48, wickets: 18, highScore: "21", bestFigures: "4/22",
        performances: [
          { matchId: "12", date: "Oct 19, 2026", opponent: "Strikers", batting: "8* (4)", bowling: "4/22", result: "Won by 6 wickets", playerOfMatch: true },
          { matchId: "14", date: "Oct 24, 2026", opponent: "Warriors CC", batting: "2 (3)", bowling: "2/34", result: "Lost by 5 wickets" },
          { matchId: "18", date: "Oct 30, 2026", opponent: "Phoenix XI", batting: "-", bowling: "3/19", result: "Won by 47 runs", playerOfMatch: true },
        ],
      },
    ],
  },
  {
    playerId: "STU007",
    slug: "amit-reddy",
    name: "Amit Reddy",
    contactNumber: "+91 98765 11007",
    team: "Warriors CC",
    teamShort: "WAR",
    teamColor: "#22c55e",
    role: "BOWLER",
    battingStyle: "Left hand bat",
    bowlingStyle: "Left arm fast",
    age: 24,
    bio: "Left-arm quick who takes the new ball. Swings it back into the right-hander and bowls the death overs.",
    stats: {
      tournamentsCount: 2,
      matches: 12, innings: 6, runs: 62, highScore: "18*", average: 12.4, strikeRate: 101.6,
      fifties: 0, hundreds: 0, fours: 4, sixes: 1,
      bowlingInnings: 12, overs: "46.0", runsConceded: 320, wickets: 29, bestFigures: "4/28",
      bowlingAverage: 11.03, economy: 6.95, bowlingStrikeRate: 9.51,
      catches: 4, stumpings: 0, runOuts: 1, playerOfMatch: 3,
    },
    recent: [
      { matchId: "11", date: "Oct 18, 2026", opponent: "Lions CC", batting: "18* (9)", bowling: "3/26", result: "Won by 24 runs", playerOfMatch: true },
      { matchId: "17", date: "Oct 28, 2026", opponent: "Titans FC", batting: "-", bowling: "2/29", result: "Lost by 3 wickets" },
    ],
    tournamentHistory: [
      {
        tournamentSlug: "summer-league-2026",
        tournamentName: "Step Up Unity Summer League 2026",
        season: "2026",
        team: "Warriors CC",
        matches: 6, runs: 31, wickets: 16, highScore: "18*", bestFigures: "4/28",
        performances: [
          { matchId: "11", date: "Oct 18, 2026", opponent: "Lions CC", batting: "18* (9)", bowling: "3/26", result: "Won by 24 runs", playerOfMatch: true },
          { matchId: "17", date: "Oct 28, 2026", opponent: "Titans FC", batting: "-", bowling: "2/29", result: "Lost by 3 wickets" },
        ],
      },
    ],
  },
  {
    playerId: "STU008",
    slug: "deepak-joshi",
    name: "Deepak Joshi",
    contactNumber: "+91 98765 11008",
    team: "Titans FC",
    teamShort: "TIT",
    teamColor: "#a855f7",
    role: "BOWLER",
    battingStyle: "Right hand bat",
    bowlingStyle: "Right arm leg break",
    age: 30,
    bio: "Leg-spinner who bowls through the middle overs. Uses drift and the googly to beat the outside edge.",
    stats: {
      tournamentsCount: 2,
      matches: 11, innings: 6, runs: 45, highScore: "14", average: 9.0, strikeRate: 85.0,
      fifties: 0, hundreds: 0, fours: 2, sixes: 0,
      bowlingInnings: 11, overs: "41.0", runsConceded: 295, wickets: 27, bestFigures: "3/19",
      bowlingAverage: 10.92, economy: 7.19, bowlingStrikeRate: 9.11,
      catches: 5, stumpings: 0, runOuts: 0, playerOfMatch: 2,
    },
    recent: [
      { matchId: "13", date: "Oct 22, 2026", opponent: "Phoenix XI", batting: "11 (7)", bowling: "3/19", result: "Won by 31 runs", playerOfMatch: true },
      { matchId: "17", date: "Oct 28, 2026", opponent: "Warriors CC", batting: "-", bowling: "2/27", result: "Won by 3 wickets" },
    ],
    tournamentHistory: [
      {
        tournamentSlug: "summer-league-2026",
        tournamentName: "Step Up Unity Summer League 2026",
        season: "2026",
        team: "Titans FC",
        matches: 5, runs: 22, wickets: 15, highScore: "11", bestFigures: "3/19",
        performances: [
          { matchId: "13", date: "Oct 22, 2026", opponent: "Phoenix XI", batting: "11 (7)", bowling: "3/19", result: "Won by 31 runs", playerOfMatch: true },
          { matchId: "17", date: "Oct 28, 2026", opponent: "Warriors CC", batting: "-", bowling: "2/27", result: "Won by 3 wickets" },
        ],
      },
    ],
  },
  {
    playerId: "STU009",
    slug: "manish-gupta",
    name: "Manish Gupta",
    contactNumber: "+91 98765 11009",
    team: "Phoenix XI",
    teamShort: "PHX",
    teamColor: "#06b6d4",
    role: "ALL_ROUNDER",
    battingStyle: "Right hand bat",
    bowlingStyle: "Left arm orthodox",
    age: 27,
    bio: "Left-arm spinner and lower-order hitter. Often the difference in tight games with bat or ball.",
    stats: {
      tournamentsCount: 2,
      matches: 13, innings: 11, runs: 395, highScore: "54", average: 39.5, strikeRate: 128.6,
      fifties: 1, hundreds: 0, fours: 31, sixes: 14,
      bowlingInnings: 13, overs: "47.0", runsConceded: 345, wickets: 25, bestFigures: "3/24",
      bowlingAverage: 13.8, economy: 7.34, bowlingStrikeRate: 11.28,
      catches: 7, stumpings: 0, runOuts: 1, playerOfMatch: 2,
    },
    recent: [
      { matchId: "13", date: "Oct 22, 2026", opponent: "Titans FC", batting: "46 (33)", bowling: "2/24", result: "Lost by 31 runs" },
      { matchId: "15", date: "Oct 25, 2026", opponent: "Lions CC", batting: "17 (12)", bowling: "3/24", result: "Lost by 4 wickets" },
    ],
    tournamentHistory: [
      {
        tournamentSlug: "summer-league-2026",
        tournamentName: "Step Up Unity Summer League 2026",
        season: "2026",
        team: "Phoenix XI",
        matches: 6, runs: 210, wickets: 14, highScore: "46", bestFigures: "3/24",
        performances: [
          { matchId: "13", date: "Oct 22, 2026", opponent: "Titans FC", batting: "46 (33)", bowling: "2/24", result: "Lost by 31 runs" },
          { matchId: "15", date: "Oct 25, 2026", opponent: "Lions CC", batting: "17 (12)", bowling: "3/24", result: "Lost by 4 wickets" },
        ],
      },
    ],
  },
  {
    playerId: "STU010",
    slug: "rajesh-nair",
    name: "Rajesh Nair",
    contactNumber: "+91 98765 11010",
    team: "Strikers",
    teamShort: "STR",
    teamColor: "#f59e0b",
    role: "BOWLER",
    battingStyle: "Right hand bat",
    bowlingStyle: "Right arm medium",
    age: 32,
    bio: "Veteran seam bowler who relies on accuracy and changes of pace, especially at the death.",
    stats: {
      tournamentsCount: 2,
      matches: 14, innings: 6, runs: 42, highScore: "12", average: 10.5, strikeRate: 82.3,
      fifties: 0, hundreds: 0, fours: 3, sixes: 0,
      bowlingInnings: 14, overs: "52.0", runsConceded: 390, wickets: 26, bestFigures: "3/26",
      bowlingAverage: 15.0, economy: 7.5, bowlingStrikeRate: 12.0,
      catches: 3, stumpings: 0, runOuts: 0, playerOfMatch: 1,
    },
    recent: [
      { matchId: "12", date: "Oct 19, 2026", opponent: "Eagles United", batting: "-", bowling: "1/31", result: "Lost by 6 wickets" },
      { matchId: "11", date: "Oct 18, 2026", opponent: "Lions CC", batting: "9* (6)", bowling: "2/28", result: "Won by 24 runs" },
    ],
    tournamentHistory: [
      {
        tournamentSlug: "summer-league-2026",
        tournamentName: "Step Up Unity Summer League 2026",
        season: "2026",
        team: "Strikers",
        matches: 6, runs: 18, wickets: 13, highScore: "9", bestFigures: "3/26",
        performances: [
          { matchId: "12", date: "Oct 19, 2026", opponent: "Eagles United", batting: "-", bowling: "1/31", result: "Lost by 6 wickets" },
          { matchId: "11", date: "Oct 18, 2026", opponent: "Lions CC", batting: "9* (6)", bowling: "2/28", result: "Won by 24 runs" },
        ],
      },
    ],
  },
];

/** Read approved registered players stored in localStorage */
function getStoredApprovedPlayers(): PlayerRecord[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem("stepup_permanent_players")
    if (!raw) return []
    return JSON.parse(raw) as PlayerRecord[]
  } catch {
    return []
  }
}

/**
 * Returns all active players, merging seeded players and approved registrations.
 */
export function getAllApprovedPlayers(): PlayerRecord[] {
  const stored = getStoredApprovedPlayers()
  const map = new Map<string, PlayerRecord>()
  for (const p of players) {
    map.set(p.playerId, p)
  }
  for (const p of stored) {
    map.set(p.playerId, p)
  }
  return Array.from(map.values())
}

/**
 * Find player by slug or permanent Player ID (e.g. STU001 or rahul-sharma).
 */
export function findPlayerBySlug(identifier: string | undefined): PlayerRecord | undefined {
  if (!identifier) return undefined
  const clean = identifier.trim().toLowerCase()
  const all = getAllApprovedPlayers()

  return (
    all.find((p) => p.slug.toLowerCase() === clean) ||
    all.find((p) => p.playerId.toLowerCase() === clean)
  )
}

/** Resolve a display name or Player ID to its profile record. */
export function findPlayerByName(nameOrId: string): PlayerRecord | undefined {
  if (!nameOrId) return undefined
  const clean = nameOrId.trim().toLowerCase()
  const all = getAllApprovedPlayers()

  return (
    all.find((p) => p.name.toLowerCase() === clean) ||
    all.find((p) => p.playerId.toLowerCase() === clean)
  )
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
