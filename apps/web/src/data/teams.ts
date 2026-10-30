// ---------------------------------------------------------------------------
// UI demo team directory. One shared source so every team mention on the public
// site links to the same team history page and shows the same numbers. When the
// API is wired these records are replaced by /api/v1/teams/:slug responses
// (season records derived from completed scorecards, never stored by hand).
// ---------------------------------------------------------------------------

import { players, type PlayerRecord } from "./players";

export interface DemoMatch {
  id: string;
  date: string;
  tournament: string;
  teamA: string;
  teamB: string;
  status: "COMPLETED" | "SCHEDULED";
  result?: string;
  venue: string;
}

export interface TeamHonor {
  label: string;
  season: string;
}

export interface TeamRecord {
  slug: string;
  name: string;
  short: string;
  color: string;
  founded: number;
  homeGround: string;
  captain: string;
  coach: string;
  about: string;
  tournaments: number;
  squadSize: number;
  stats: {
    position: number;
    played: number;
    won: number;
    lost: number;
    tied: number;
    noResult: number;
    points: number;
    nrr: string;
    titles: number;
  };
  honors: TeamHonor[];
}

export const demoMatches: DemoMatch[] = [
  {
    id: "11",
    date: "Oct 18, 2026",
    tournament: "Summer League 2026",
    teamA: "Warriors CC",
    teamB: "Lions CC",
    status: "COMPLETED",
    result: "Warriors CC won by 24 runs",
    venue: "Unity Ground A",
  },
  {
    id: "12",
    date: "Oct 19, 2026",
    tournament: "Summer League 2026",
    teamA: "Eagles United",
    teamB: "Strikers",
    status: "COMPLETED",
    result: "Eagles United won by 6 wickets",
    venue: "Unity Ground B",
  },
  {
    id: "13",
    date: "Oct 22, 2026",
    tournament: "Summer League 2026",
    teamA: "Titans FC",
    teamB: "Phoenix XI",
    status: "COMPLETED",
    result: "Titans FC won by 31 runs",
    venue: "Main Stadium",
  },
  {
    id: "14",
    date: "Oct 24, 2026",
    tournament: "Summer League 2026",
    teamA: "Warriors CC",
    teamB: "Eagles United",
    status: "COMPLETED",
    result: "Warriors CC won by 5 wickets",
    venue: "Unity Ground A",
  },
  {
    id: "15",
    date: "Oct 25, 2026",
    tournament: "Summer League 2026",
    teamA: "Lions CC",
    teamB: "Phoenix XI",
    status: "COMPLETED",
    result: "Lions CC won by 4 wickets",
    venue: "Unity Ground B",
  },
  {
    id: "16",
    date: "Oct 26, 2026",
    tournament: "Summer League 2026",
    teamA: "Strikers",
    teamB: "Titans FC",
    status: "COMPLETED",
    result: "Strikers won by 12 runs",
    venue: "Main Stadium",
  },
  {
    id: "17",
    date: "Oct 28, 2026",
    tournament: "Summer League 2026",
    teamA: "Warriors CC",
    teamB: "Titans FC",
    status: "COMPLETED",
    result: "Titans FC won by 3 wickets",
    venue: "Unity Ground A",
  },
  {
    id: "18",
    date: "Oct 30, 2026",
    tournament: "Summer League 2026",
    teamA: "Eagles United",
    teamB: "Phoenix XI",
    status: "COMPLETED",
    result: "Eagles United won by 47 runs",
    venue: "Unity Ground B",
  },
  {
    id: "19",
    date: "Nov 1, 2026",
    tournament: "Summer League 2026",
    teamA: "Lions CC",
    teamB: "Strikers",
    status: "SCHEDULED",
    venue: "Unity Ground A",
  },
  {
    id: "20",
    date: "Nov 2, 2026",
    tournament: "Summer League 2026",
    teamA: "Warriors CC",
    teamB: "Strikers",
    status: "SCHEDULED",
    venue: "Main Stadium",
  },
  {
    id: "21",
    date: "Nov 3, 2026",
    tournament: "Summer League 2026",
    teamA: "Eagles United",
    teamB: "Titans FC",
    status: "SCHEDULED",
    venue: "Unity Ground B",
  },
  {
    id: "22",
    date: "Nov 4, 2026",
    tournament: "Summer League 2026",
    teamA: "Lions CC",
    teamB: "Titans FC",
    status: "SCHEDULED",
    venue: "Unity Ground A",
  },
  {
    id: "23",
    date: "Nov 5, 2026",
    tournament: "Summer League 2026",
    teamA: "Phoenix XI",
    teamB: "Strikers",
    status: "SCHEDULED",
    venue: "Main Stadium",
  },
  {
    id: "24",
    date: "Nov 6, 2026",
    tournament: "Summer League 2026",
    teamA: "Warriors CC",
    teamB: "Phoenix XI",
    status: "SCHEDULED",
    venue: "Unity Ground B",
  },
];

export const teams: TeamRecord[] = [
  {
    slug: "warriors-cc",
    name: "Warriors CC",
    short: "WAR",
    color: "#22c55e",
    founded: 2014,
    homeGround: "Unity Ground A",
    captain: "Rahul Sharma",
    coach: "Dinesh Karthik",
    about:
      "The most decorated side in the league, built around a dominant top order and a left-arm new-ball pair. Warriors CC have reached every Summer League final since 2023.",
    tournaments: 2,
    squadSize: 15,
    stats: {
      position: 1,
      played: 6,
      won: 5,
      lost: 1,
      tied: 0,
      noResult: 0,
      points: 10,
      nrr: "+1.452",
      titles: 3,
    },
    honors: [
      { label: "Champions", season: "Summer League 2025" },
      { label: "Champions", season: "Winter T20 2024" },
      { label: "Runners-up", season: "Unity Cup 2025" },
    ],
  },
  {
    slug: "eagles-united",
    name: "Eagles United",
    short: "EAG",
    color: "#3b82f6",
    founded: 2016,
    homeGround: "Unity Ground B",
    captain: "Arjun Patel",
    coach: "Simon Katich",
    about:
      "A balanced outfit with the competition's leading wicket-taker and a middle order that bats deep. Eagles United are the current Unity Cup holders.",
    tournaments: 2,
    squadSize: 16,
    stats: {
      position: 2,
      played: 6,
      won: 4,
      lost: 2,
      tied: 0,
      noResult: 0,
      points: 8,
      nrr: "+0.873",
      titles: 1,
    },
    honors: [
      { label: "Champions", season: "Unity Cup 2025" },
      { label: "Runners-up", season: "Summer League 2025" },
    ],
  },
  {
    slug: "titans-fc",
    name: "Titans FC",
    short: "TIT",
    color: "#a855f7",
    founded: 2017,
    homeGround: "Main Stadium",
    captain: "Vikram Singh",
    coach: "Brad Hodge",
    about:
      "An aggressive young side that plays spin through the middle overs and attacks with the bat. Titans FC won the Winter T20 title in their breakout season.",
    tournaments: 1,
    squadSize: 14,
    stats: {
      position: 3,
      played: 5,
      won: 3,
      lost: 2,
      tied: 0,
      noResult: 0,
      points: 6,
      nrr: "+0.215",
      titles: 1,
    },
    honors: [{ label: "Champions", season: "Winter T20 2025" }],
  },
  {
    slug: "strikers",
    name: "Strikers",
    short: "STR",
    color: "#f59e0b",
    founded: 2018,
    homeGround: "Unity Ground A",
    captain: "Karan Mehta",
    coach: "Ravi Shastri",
    about:
      "A street-smart team that relies on sharp fielding and death bowling. Strikers have a habit of taking games to the final over.",
    tournaments: 1,
    squadSize: 15,
    stats: {
      position: 4,
      played: 6,
      won: 2,
      lost: 3,
      tied: 1,
      noResult: 0,
      points: 5,
      nrr: "-0.342",
      titles: 0,
    },
    honors: [{ label: "Runners-up", season: "Winter T20 2025" }],
  },
  {
    slug: "lions-cc",
    name: "Lions CC",
    short: "LIO",
    color: "#ef4444",
    founded: 2012,
    homeGround: "Unity Ground B",
    captain: "Rohit Kumar",
    coach: "Mahela Jayawardene",
    about:
      "One of the league's founding clubs, known for experienced campaigners and patient chases. Lions CC are always dangerous in knockout cricket.",
    tournaments: 1,
    squadSize: 16,
    stats: {
      position: 5,
      played: 6,
      won: 2,
      lost: 4,
      tied: 0,
      noResult: 0,
      points: 4,
      nrr: "-0.688",
      titles: 1,
    },
    honors: [{ label: "Champions", season: "Unity Cup 2024" }],
  },
  {
    slug: "phoenix-xi",
    name: "Phoenix XI",
    short: "PHX",
    color: "#06b6d4",
    founded: 2020,
    homeGround: "Multi-Purpose Oval",
    captain: "Manish Gupta",
    coach: "Tom Moody",
    about:
      "A young squad with a strong spin attack and plenty of energy in the field. Phoenix XI are chasing their first silverware in the Summer League.",
    tournaments: 1,
    squadSize: 15,
    stats: {
      position: 6,
      played: 5,
      won: 1,
      lost: 3,
      tied: 1,
      noResult: 0,
      points: 3,
      nrr: "-1.102",
      titles: 0,
    },
    honors: [{ label: "Fair Play Award", season: "Summer League 2025" }],
  },
];

const byName = new Map(teams.map((team) => [team.name.toLowerCase(), team]));
const bySlug = new Map(teams.map((team) => [team.slug, team]));

export function findTeamBySlug(slug: string | undefined): TeamRecord | undefined {
  return slug ? bySlug.get(slug) : undefined;
}

/** Resolve a display name to its team record (undefined for unknown names). */
export function findTeamByName(name: string): TeamRecord | undefined {
  return byName.get(name.trim().toLowerCase());
}

/** Players with a recorded profile who play for this team. */
export function teamSquad(team: TeamRecord): PlayerRecord[] {
  return players.filter((player) => player.team === team.name);
}

/** Recent and upcoming matches involving this team, oldest first. */
export function teamMatches(team: TeamRecord): DemoMatch[] {
  return demoMatches.filter(
    (match) => match.teamA === team.name || match.teamB === team.name,
  );
}

/** Most recent results first, e.g. ["W", "L", "W"]. */
export function teamForm(team: TeamRecord): ("W" | "L" | "T")[] {
  return teamMatches(team)
    .filter((match) => match.status === "COMPLETED" && match.result)
    .map((match) => {
      if (match.result!.toLowerCase().includes("tied")) return "T";
      return match.result!.startsWith(team.name) ? "W" : "L";
    })
    .reverse();
}

export interface TournamentOption {
  slug: string;
  name: string;
  format: string;
  status: string;
  season: string;
  teamsCount: number;
}

export const tournamentsList: TournamentOption[] = [
  {
    slug: "summer-league-2026",
    name: "Step Up Unity Summer League 2026",
    format: "League · T20",
    status: "IN_PROGRESS",
    season: "2026",
    teamsCount: 6,
  },
  {
    slug: "unity-cup-2026",
    name: "Unity Cup Knockout 2026",
    format: "Knockout",
    status: "REGISTRATION_OPEN",
    season: "2026",
    teamsCount: 4,
  },
  {
    slug: "winter-t20-2025",
    name: "Winter T20 Championship 2025",
    format: "League & Knockout",
    status: "COMPLETED",
    season: "2025",
    teamsCount: 4,
  },
];

export const tournamentTeamsMap: Record<string, string[]> = {
  "summer-league-2026": [
    "warriors-cc",
    "eagles-united",
    "titans-fc",
    "strikers",
    "lions-cc",
    "phoenix-xi",
  ],
  "unity-cup-2026": [
    "warriors-cc",
    "eagles-united",
    "lions-cc",
    "strikers",
  ],
  "winter-t20-2025": [
    "titans-fc",
    "strikers",
    "warriors-cc",
    "eagles-united",
  ],
};

export function getTeamsByTournament(tournamentSlug: string | undefined): TeamRecord[] {
  if (!tournamentSlug || tournamentSlug === "all") {
    return teams;
  }
  const slugs = tournamentTeamsMap[tournamentSlug] ?? [];
  return teams.filter((t) => slugs.includes(t.slug));
}
