// Exports a snapshot of the public API for the GitHub Pages static demo.
//
// GitHub Pages can only serve static files, so the deployed build ships this
// snapshot and `src/lib/demo.ts` answers the public read endpoints from it.
// Run `npm run dev` first, then `npm run demo:export`.
import { mkdir, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const apiBase = process.env.DEMO_API_BASE ?? "http://localhost:4000/api/v1";
const outDir = resolve(process.cwd(), "apps/web/public/demo-data");

// Remove stale snapshots first. Player and match URLs contain database IDs, so
// a reseed changes every filename and old files would otherwise be precached.
await rm(outDir, { recursive: true, force: true });

async function get(path) {
  const response = await fetch(`${apiBase}${path}`);
  if (!response.ok) {
    throw new Error(`GET ${path} failed with HTTP ${response.status}`);
  }
  return response.json();
}

async function writeJson(file, value) {
  const target = resolve(outDir, file);
  await mkdir(resolve(target, ".."), { recursive: true });
  await writeFile(target, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  console.log(`wrote demo-data/${file}`);
}

const [summary, matches, leaderboards, tournaments, teams, players] =
  await Promise.all([
    get("/summary"),
    get("/matches"),
    get("/leaderboards"),
    get("/tournaments"),
    get("/teams"),
    get("/players"),
  ]);

await Promise.all([
  writeJson("summary.json", summary),
  writeJson("matches.json", matches),
  writeJson("leaderboards.json", leaderboards),
  writeJson("tournaments.json", tournaments),
  writeJson("teams.json", teams),
  writeJson("players.json", players),
]);

await Promise.all(
  (matches.items ?? []).map(async (match) => {
    const detail = await get(`/matches/${match.id}`);
    await writeJson(`matches/${match.id}.json`, detail);
  }),
);

await Promise.all(
  (tournaments.items ?? []).map(async (tournament) => {
    const detail = await get(`/tournaments/${tournament.slug}`);
    await writeJson(`tournaments/${tournament.slug}.json`, detail);
  }),
);

await Promise.all(
  (teams.items ?? []).map(async (team) => {
    const detail = await get(`/teams/${team.slug}`);
    await writeJson(`teams/${team.slug}.json`, detail);
  }),
);

await Promise.all(
  (players.items ?? []).map(async (player) => {
    const detail = await get(`/players/${player.slug}`);
    await writeJson(`players/${player.slug}.json`, detail);
  }),
);

await writeJson("meta.json", {
  generatedAt: new Date().toISOString(),
  source: apiBase,
  note: "Static snapshot for the GitHub Pages demo. Admin features require the API.",
});
