import { ApiError } from "@/lib/apiError"

// ---------------------------------------------------------------------------
// Static demo data layer for GitHub Pages.
//
// `scripts/export-demo-data.mjs` snapshots every public read endpoint into
// `public/demo-data`. The deployed build cannot run the Express/Prisma API, so
// these files keep the public site useful offline. Admin mutations are
// deliberately rejected: they need the real API and database.
// ---------------------------------------------------------------------------

const demoRoot = `${import.meta.env.BASE_URL}demo-data/`
const cache = new Map<string, Promise<unknown>>()

function demoFile(path: string): string | null {
  const clean = path.split("?")[0] ?? ""

  if (clean === "/summary") return "summary.json"
  if (clean === "/leaderboards") return "leaderboards.json"
  if (clean === "/matches") return "matches.json"
  if (clean === "/tournaments") return "tournaments.json"
  if (clean === "/teams") return "teams.json"
  if (clean === "/players") return "players.json"

  const prefixes: Array<[string, string]> = [
    ["/matches/", "matches"],
    ["/tournaments/", "tournaments"],
    ["/teams/", "teams"],
    ["/players/", "players"],
  ]

  for (const [prefix, folder] of prefixes) {
    if (clean.startsWith(prefix)) {
      const id = clean.slice(prefix.length)
      if (!id || id.includes("/")) return null
      return `${folder}/${id}.json`
    }
  }

  return null
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "player"
  )
}

async function loadJson<T>(url: string): Promise<T> {
  let request = cache.get(url)
  if (!request) {
    request = fetch(url)
      .then(async (response) => {
        const contentType = response.headers.get("content-type") ?? ""
        if (!response.ok || !contentType.includes("application/json")) {
          throw new ApiError(
            404,
            "DEMO_DATA_MISSING",
            `The demo snapshot ${url} could not be loaded.`,
          )
        }
        return response.json() as Promise<unknown>
      })
      .catch((error: unknown) => {
        // A failed snapshot can be retried after a new deployment.
        cache.delete(url)
        throw error
      })
    cache.set(url, request)
  }
  return (await request) as T
}

export async function demoFetch<T>(path: string, method: string): Promise<T> {
  if (path.startsWith("/auth/")) {
    throw new ApiError(
      401,
      "DEMO_AUTH_DISABLED",
      "Admin sign-in needs the live API. This GitHub Pages build is a read-only demo.",
    )
  }

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    throw new ApiError(
      403,
      "DEMO_READ_ONLY",
      "This GitHub Pages build is a read-only demo. Run the app locally with `npm run dev` to use the admin tools.",
    )
  }

  const file = demoFile(path)
  if (!file) {
    throw new ApiError(404, "DEMO_DATA_MISSING", `No demo snapshot exists for ${path}.`)
  }

  try {
    return await loadJson<T>(`${demoRoot}${file}`)
  } catch (error) {
    // PlayerLink builds name-only routes (`/players/aaqil-hussain`) while the
    // exported profiles are keyed by the API slug (`aaqil-hussain-cmxn0h`).
    // Resolve the short form through the player index before giving up.
    if (file.startsWith("players/") && error instanceof ApiError && error.status === 404) {
      const key = decodeURIComponent(path.split("?")[0]!.slice("/players/".length))
      const list = await loadJson<{ items?: Array<{ slug: string; name: string }> }>(
        `${demoRoot}players.json`,
      )
      const match = (list.items ?? []).find(
        (player) =>
          player.slug === key ||
          player.slug.startsWith(`${key}-`) ||
          slugify(player.name) === key,
      )
      if (match) return await loadJson<T>(`${demoRoot}players/${match.slug}.json`)
    }
    throw error
  }
}
