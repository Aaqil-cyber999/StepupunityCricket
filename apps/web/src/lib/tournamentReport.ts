import { apiFetch } from "@/lib/api"
import type { CustomFixtureState } from "@/components/MyOwnFixturePanel"

interface PublicTournamentStandingRow {
  teamId: string
  teamName: string
  played: number
  won: number
  lost: number
  tied: number
  noResult: number
  points: number
  nrr: number | null
}

interface PublicTournamentMatch {
  id: string
  stage: string
  round?: number | null
  status: string
  scheduledAt: string
  venue?: string | null
  group?: { id: string; name: string } | null
  teamA: { id: string; name: string; shortName?: string | null; colorHex?: string }
  teamB: { id: string; name: string; shortName?: string | null; colorHex?: string }
  winner?: { id: string; name: string } | null
  resultNote?: string | null
  innings?: Array<{
    battingTeamId: string
    runs: number
    wickets: number
    overs?: string | number | null
  }>
}

interface PublicTournamentDetail {
  id: string
  name: string
  slug: string
  status: string
  venue: string
  startDate: string
  endDate?: string | null
  oversPerInnings: number
  playersPerSide: number
  maxSquadSize: number
  knockoutTeams: number
  teams: Array<{ id: string; name: string; shortName?: string | null; colorHex?: string }>
  groups?: Array<{
    id: string
    name: string
    teams?: Array<{ id: string; name: string; colorHex?: string }>
    standings?: PublicTournamentStandingRow[]
  }>
  standings?: PublicTournamentStandingRow[]
  matches?: PublicTournamentMatch[]
  stats?: {
    topRunScorers: Array<{ playerId: string; name: string; runs: number }>
    topWicketTakers: Array<{ playerId: string; name: string; wickets: number }>
  }
}

export interface CustomKnockoutPair {
  labelA: string
  labelB: string
}

export interface ReportKnockoutData {
  enabled: boolean
  size: number
  stages?: string[]
  firstRound?: Array<{
    slot: number
    teamA: { id: string; name: string; groupName: string; position: number }
    teamB: { id: string; name: string; groupName: string; position: number }
  }>
  rounds: Array<{
    stage: string
    matches: Array<{
      id: string
      stage: string
      status: string
      scheduledAt: string
      teamA: { id: string; name: string; colorHex?: string }
      teamB: { id: string; name: string; colorHex?: string }
      winner: { id: string; name: string } | null
    }>
  }>
}

const STAGE_LABELS: Record<string, string> = {
  LEAGUE: "Group / League",
  ROUND_OF_16: "Round of 16",
  QUARTER: "Quarter-Final",
  SEMI: "Semi-Final",
  FINAL: "Final",
  OTHER: "Match",
}

const STAGE_SHORT: Record<string, string> = {
  ROUND_OF_16: "R16",
  QUARTER: "QF",
  SEMI: "SF",
  FINAL: "Final",
}

function positionText(pos: number): string {
  if (pos === 1) return "Winner"
  if (pos === 2) return "Runner-up"
  return `#${pos}`
}

function stagesForSize(size: number): string[] {
  if (size === 2) return ["FINAL"]
  if (size === 4) return ["SEMI", "FINAL"]
  if (size === 8) return ["QUARTER", "SEMI", "FINAL"]
  if (size === 16) return ["ROUND_OF_16", "QUARTER", "SEMI", "FINAL"]
  return []
}

function buildProjectedFirstRound(
  groupNames: string[],
  size: number,
): Array<{ labelA: string; labelB: string }> {
  const matchCount = Math.floor(size / 2)
  if (matchCount <= 0) return []

  if (groupNames.length === 0) {
    return Array.from({ length: matchCount }, (_, i) => ({
      labelA: `Seed #${i + 1}`,
      labelB: `Seed #${size - i}`,
    }))
  }

  if (groupNames.length === 1) {
    const g = groupNames[0]!
    return Array.from({ length: matchCount }, (_, i) => ({
      labelA: `${g} ${positionText(i + 1)}`,
      labelB: `${g} ${positionText(size - i)}`,
    }))
  }

  // Cross-group pairing: Group Winner vs another Group's Runner-up
  if (size === 2 && groupNames.length >= 2) {
    return [{ labelA: `${groupNames[0]} Winner`, labelB: `${groupNames[1]} Winner` }]
  }

  const pairs: Array<{ labelA: string; labelB: string }> = []
  const perGroup = Math.max(1, Math.ceil(size / groupNames.length))
  if (perGroup === 2 && groupNames.length === matchCount) {
    // Classic cross-pair: Group A Winner vs Group B Runner-up, Group B Winner vs Group A Runner-up, etc.
    for (let i = 0; i < groupNames.length; i += 1) {
      const opp = (i + 1) % groupNames.length
      pairs.push({
        labelA: `${groupNames[i]} Winner`,
        labelB: `${groupNames[opp]} Runner-up`,
      })
    }
    return pairs
  }

  // General fallback for any group count & bracket size
  const slots: string[] = []
  for (let pos = 1; pos <= perGroup; pos += 1) {
    for (const g of groupNames) {
      if (slots.length < size) {
        slots.push(`${g} ${positionText(pos)}`)
      }
    }
  }
  while (slots.length < size) {
    slots.push(`Qualifier #${slots.length + 1}`)
  }
  for (let i = 0; i < matchCount; i += 1) {
    pairs.push({
      labelA: slots[i]!,
      labelB: slots[size - 1 - i]!,
    })
  }
  return pairs
}

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

function fmtDate(iso?: string | null): string {
  if (!iso) return "—"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

function fmtDateTime(iso?: string | null): string {
  if (!iso) return "—"
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function fmtNrr(nrr: number | null | undefined): string {
  if (nrr === null || nrr === undefined || !Number.isFinite(nrr)) return "0.000"
  return (nrr >= 0 ? "+" : "") + nrr.toFixed(3)
}

function teamScore(match: PublicTournamentMatch, teamId: string): string {
  const inn = match.innings?.find((row) => row.battingTeamId === teamId)
  if (!inn) return "—"
  const ov = inn.overs !== null && inn.overs !== undefined ? ` (${inn.overs} ov)` : ""
  return `${inn.runs}/${inn.wickets}${ov}`
}

function renderStandingsTable(rows: PublicTournamentStandingRow[]): string {
  if (!rows.length) {
    return `<p class="muted">No standings recorded yet.</p>`
  }
  return `
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Team</th>
          <th class="num">M</th>
          <th class="num">W</th>
          <th class="num">L</th>
          <th class="num">T</th>
          <th class="num">NR</th>
          <th class="num">Pts</th>
          <th class="num">NRR</th>
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (row, idx) => `
          <tr class="${idx < 2 ? "qual-row" : ""}">
            <td>${idx + 1}</td>
            <td><strong>${esc(row.teamName)}</strong></td>
            <td class="num">${row.played}</td>
            <td class="num">${row.won}</td>
            <td class="num">${row.lost}</td>
            <td class="num">${row.tied}</td>
            <td class="num">${row.noResult}</td>
            <td class="num"><strong>${row.points}</strong></td>
            <td class="num">${fmtNrr(row.nrr)}</td>
          </tr>`,
          )
          .join("")}
      </tbody>
    </table>
  `
}

function renderGroupFlowChart(
  detail: PublicTournamentDetail,
  matches: PublicTournamentMatch[],
): string {
  const groups = detail.groups ?? []
  if (groups.length === 0) {
    const leagueMatches = matches.filter((m) => m.stage === "LEAGUE")
    if (leagueMatches.length === 0) {
      return `<p class="muted">No group or league fixtures scheduled yet.</p>`
    }
    return `
      <div class="group-flow-grid">
        <div class="group-flow-card">
          <div class="gf-head">League Stage <span>${leagueMatches.length} matches</span></div>
          <div class="gf-matches">
            ${leagueMatches
              .map(
                (m, idx) => `
              <div class="gf-match">
                <span class="gf-num">M${idx + 1}</span>
                <span class="gf-teams"><strong>${esc(m.teamA.name)}</strong> vs <strong>${esc(m.teamB.name)}</strong></span>
                <span class="gf-res">${esc(m.winner ? `${m.winner.name} won` : fmtDateTime(m.scheduledAt))}</span>
              </div>`,
              )
              .join("")}
          </div>
        </div>
      </div>
    `
  }

  return `
    <div class="group-flow-grid">
      ${groups
        .map((group) => {
          const groupMatches = matches.filter((m) => m.group?.id === group.id)
          const groupTeams =
            group.teams && group.teams.length > 0
              ? group.teams
              : (group.standings ?? []).map((s) => ({ id: s.teamId, name: s.teamName }))
          return `
            <div class="group-flow-card">
              <div class="gf-head">
                <span>${esc(group.name)}</span>
                <span>${groupTeams.length} teams · ${groupMatches.length} matches</span>
              </div>
              <div class="gf-teams-list">
                ${groupTeams
                  .map((t) => `<span class="gf-chip">${esc(t.name)}</span>`)
                  .join("")}
              </div>
              <div class="gf-matches">
                ${
                  groupMatches.length === 0
                    ? `<p class="muted" style="padding:8px 10px;">No round-robin fixtures created yet.</p>`
                    : groupMatches
                        .map(
                          (m, idx) => `
                        <div class="gf-match">
                          <span class="gf-num">M${idx + 1}</span>
                          <span class="gf-teams"><strong>${esc(m.teamA.name)}</strong> vs <strong>${esc(m.teamB.name)}</strong></span>
                          <span class="gf-res">${
                            m.status === "COMPLETED" && m.winner
                              ? `${esc(teamScore(m, m.teamA.id))} vs ${esc(teamScore(m, m.teamB.id))} · <strong>${esc(m.winner.name)}</strong>`
                              : esc(fmtDateTime(m.scheduledAt))
                          }</span>
                        </div>`,
                        )
                        .join("")
                }
              </div>
            </div>
          `
        })
        .join("")}
    </div>
  `
}

function renderBracket(
  detail: PublicTournamentDetail,
  knockout: ReportKnockoutData | null | undefined,
  matches: PublicTournamentMatch[],
  customFirstRound?: CustomKnockoutPair[],
): string {
  const size = knockout?.size || detail.knockoutTeams || 0
  const stages =
    knockout?.stages && knockout.stages.length > 0
      ? knockout.stages
      : stagesForSize(size)

  if (stages.length === 0) {
    return `<p class="muted">Group-stage only tournament (no knockout rounds configured).</p>`
  }

  const matchById = new Map(matches.map((m) => [m.id, m]))
  const groupNames = (detail.groups ?? []).map((g) => g.name)

  interface BracketSlotCard {
    title: string
    teamA: string
    subA?: string
    teamB: string
    subB?: string
    scoreA?: string
    scoreB?: string
    winnerName?: string | null
    footer: string
    isProjected: boolean
  }

  const rounds: Array<{ stage: string; cards: BracketSlotCard[] }> = []

  stages.forEach((stage, stageIdx) => {
    const short = STAGE_SHORT[stage] ?? stage
    const expectedCount = Math.max(1, Math.floor(size / Math.pow(2, stageIdx + 1)))

    const existingRound = knockout?.rounds?.find((r) => r.stage === stage)
    const stageMatches =
      existingRound?.matches?.map((m) => {
        const full = matchById.get(m.id)
        return {
          id: m.id,
          teamA: m.teamA.name,
          teamB: m.teamB.name,
          scoreA: full ? teamScore(full, m.teamA.id) : "",
          scoreB: full ? teamScore(full, m.teamB.id) : "",
          winnerName: m.winner?.name ?? null,
          status: m.status,
          scheduledAt: m.scheduledAt,
        }
      }) ??
      matches
        .filter((m) => m.stage === stage)
        .map((m) => ({
          id: m.id,
          teamA: m.teamA.name,
          teamB: m.teamB.name,
          scoreA: teamScore(m, m.teamA.id),
          scoreB: teamScore(m, m.teamB.id),
          winnerName: m.winner?.name ?? null,
          status: m.status,
          scheduledAt: m.scheduledAt,
        }))

    if (stageMatches.length > 0) {
      rounds.push({
        stage,
        cards: stageMatches.map((m, idx) => ({
          title: expectedCount === 1 ? STAGE_LABELS[stage] ?? stage : `${short} ${idx + 1}`,
          teamA: m.teamA,
          teamB: m.teamB,
          scoreA: m.scoreA,
          scoreB: m.scoreB,
          winnerName: m.winnerName,
          footer: m.winnerName ? `Winner: ${m.winnerName}` : `${m.status} · ${fmtDateTime(m.scheduledAt)}`,
          isProjected: false,
        })),
      })
      return
    }

    // No actual matches yet for this round -> build visual progression slots!
    if (stageIdx === 0) {
      if (customFirstRound && customFirstRound.length === expectedCount) {
        rounds.push({
          stage,
          cards: customFirstRound.map((pair, idx) => ({
            title: expectedCount === 1 ? STAGE_LABELS[stage] ?? stage : `${short} ${idx + 1}`,
            teamA: pair.labelA,
            teamB: pair.labelB,
            footer: "Configured Knockout Matchup",
            isProjected: true,
          })),
        })
      } else if (knockout?.firstRound && knockout.firstRound.length > 0) {
        rounds.push({
          stage,
          cards: knockout.firstRound.map((pair, idx) => ({
            title: expectedCount === 1 ? STAGE_LABELS[stage] ?? stage : `${short} ${idx + 1}`,
            teamA: `${pair.teamA.groupName} ${positionText(pair.teamA.position)}`,
            subA: pair.teamA.name,
            teamB: `${pair.teamB.groupName} ${positionText(pair.teamB.position)}`,
            subB: pair.teamB.name,
            footer: "Projected matchup",
            isProjected: true,
          })),
        })
      } else {
        const projected = buildProjectedFirstRound(groupNames, size)
        rounds.push({
          stage,
          cards: projected.map((pair, idx) => ({
            title: expectedCount === 1 ? STAGE_LABELS[stage] ?? stage : `${short} ${idx + 1}`,
            teamA: pair.labelA,
            teamB: pair.labelB,
            footer: "Advances from Group Stage",
            isProjected: true,
          })),
        })
      }
    } else {
      const prevStage = stages[stageIdx - 1]!
      const prevShort = STAGE_SHORT[prevStage] ?? prevStage
      const cards: BracketSlotCard[] = Array.from({ length: expectedCount }, (_, idx) => ({
        title: expectedCount === 1 ? STAGE_LABELS[stage] ?? stage : `${short} ${idx + 1}`,
        teamA: `Winner of ${prevShort} ${idx * 2 + 1}`,
        teamB: `Winner of ${prevShort} ${idx * 2 + 2}`,
        footer: `Advances from ${STAGE_LABELS[prevStage] ?? prevStage}`,
        isProjected: true,
      }))
      rounds.push({ stage, cards })
    }
  })

  const finalRound = rounds.find((r) => r.stage === "FINAL")
  const champion = finalRound?.cards[0]?.winnerName ?? null

  return `
    <div class="bracket">
      ${rounds
        .map(
          (round, rIdx) => `
        <div class="bracket-col">
          <div class="bracket-stage">${esc(STAGE_LABELS[round.stage] ?? round.stage)}</div>
          <div class="bracket-matches">
            ${round.cards
              .map(
                (m) => `
              <div class="bracket-card ${m.isProjected ? "bracket-projected" : ""}">
                <div class="b-title">${esc(m.title)}</div>
                <div class="b-team ${m.winnerName && m.winnerName === m.teamA ? "b-win" : ""}">
                  <div>
                    <div>${esc(m.teamA)}</div>
                    ${m.subA ? `<div class="b-sub">Currently: ${esc(m.subA)}</div>` : ""}
                  </div>
                  ${m.scoreA ? `<span class="b-score">${esc(m.scoreA)}</span>` : ""}
                </div>
                <div class="b-team ${m.winnerName && m.winnerName === m.teamB ? "b-win" : ""}">
                  <div>
                    <div>${esc(m.teamB)}</div>
                    ${m.subB ? `<div class="b-sub">Currently: ${esc(m.subB)}</div>` : ""}
                  </div>
                  ${m.scoreB ? `<span class="b-score">${esc(m.scoreB)}</span>` : ""}
                </div>
                <div class="b-meta">${esc(m.footer)}</div>
              </div>`,
              )
              .join("")}
          </div>
        </div>
        ${rIdx < rounds.length - 1 ? `<div class="bracket-arrow">&#10140;</div>` : ""}`,
        )
        .join("")}
      <div class="bracket-arrow">&#10140;</div>
      <div class="bracket-col champion-col">
        <div class="bracket-stage">Champion</div>
        <div class="champion-card">
          <div class="trophy">&#127942;</div>
          <div class="champ-name">${esc(champion || "Winner of Final")}</div>
        </div>
      </div>
    </div>
  `
}

function renderLeaderList(
  rows: Array<{ name: string; value: number }>,
  unit: string,
  color: string,
): string {
  if (!rows.length) return `<p class="muted">No statistics recorded yet.</p>`
  const max = Math.max(1, ...rows.map((r) => r.value))
  return `
    <div class="leaders">
      ${rows
        .map(
          (row, idx) => `
        <div class="leader-row">
          <div class="leader-head">
            <span><strong>#${idx + 1}</strong> ${esc(row.name)}</span>
            <strong>${row.value} ${esc(unit)}</strong>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${Math.round((row.value / max) * 100)}%;background:${color}"></div>
          </div>
        </div>`,
        )
        .join("")}
    </div>
  `
}

function renderCustomFixtureFlow(cf: CustomFixtureState): string {
  const buildSlotMap = (groups: CustomFixtureState["round1"]["groups"]) => {
    const map = new Map<string, string>()
    for (const g of groups) {
      g.slots.forEach((s, idx) => {
        if (s) map.set(s.id, `${g.groupCode}${idx + 1}`)
      })
    }
    return map
  }
  const r1Slots = buildSlotMap(cf.round1.groups)
  const r2Slots = buildSlotMap(cf.round2.groups)

  const renderMatchList = (
    items: CustomFixtureState["round1"]["matches"],
    slots: Map<string, string>,
  ) =>
    items.length === 0
      ? `<p class="muted">No matches generated yet.</p>`
      : items
          .map((m) => {
            const sA = slots.get(m.teamA.id)
            const sB = slots.get(m.teamB.id)
            const gA = sA?.[0]
            const gB = sB?.[0]
            const label =
              sA && sB && gA && gA === gB
                ? `Group ${gA} · ${sA} vs ${sB}`
                : m.title
            const res = m.resultText || (m.status === "LIVE" ? "LIVE" : fmtDateTime(m.scheduledAt))
            return `
              <div class="gf-match">
                <span class="gf-num">${esc(m.matchNumber)}</span>
                <span class="gf-teams">
                  <strong>${sA ? `[${esc(sA)}] ` : ""}${esc(m.teamA.name)}</strong>
                  vs
                  <strong>${sB ? `[${esc(sB)}] ` : ""}${esc(m.teamB.name)}</strong>
                  <span class="muted">(${esc(label)})</span>
                </span>
                <span class="gf-res">${esc(res)}</span>
              </div>`
          })
          .join("")

  const r3Items = [
    { label: "Match 1 · Group Winners", m: cf.round3.match1, pending: "Group A 1st vs Group B 1st" },
    { label: "Match 2 · Runners-Up", m: cf.round3.match2, pending: "Group A 2nd vs Group B 2nd" },
    { label: "Match 3 · Final Qualifier", m: cf.round3.match3, pending: "Loser of Match 1 vs Winner of Match 2" },
    { label: "Match 4 · Grand Final", m: cf.round3.match4, pending: "Winner of Match 1 vs Winner of Match 3" },
  ]

  return `
    <h3>1. Round 1 – Initial Group Stage (9 Matches)</h3>
    <div class="group-flow-grid">
      <div class="group-flow-card">
        <div class="gf-head">Round 1 Schedule <span>${cf.round1.matches.length} matches</span></div>
        <div class="gf-matches">${renderMatchList(cf.round1.matches, r1Slots)}</div>
      </div>
    </div>

    ${
      cf.round2.groups.length > 0 || cf.round2.matches.length > 0
        ? `<div class="flow-divider">&#8595; Round 2 – Manual Group Stage &#8595;</div>
           <h3>2. Round 2 (6 Matches)</h3>
           <div class="group-flow-grid">
             <div class="group-flow-card">
               <div class="gf-head">Round 2 Schedule <span>${cf.round2.matches.length} matches</span></div>
               <div class="gf-matches">${renderMatchList(cf.round2.matches, r2Slots)}</div>
             </div>
           </div>`
        : ""
    }

    <div class="flow-divider">&#8595; Round 3 – Final Stage &#8595;</div>
    <h3>3. Final Stage (4 Matches)</h3>
    <div class="group-flow-grid">
      <div class="group-flow-card">
        <div class="gf-head">Qualifier Ladder <span>4 matches</span></div>
        <div class="gf-matches">
          ${r3Items
            .map((item) => {
              if (!item.m) {
                return `
                  <div class="gf-match">
                    <span class="gf-num">TBD</span>
                    <span class="gf-teams"><strong>${esc(item.label)}</strong> <span class="muted">(${esc(item.pending)})</span></span>
                    <span class="gf-res">Pending</span>
                  </div>`
              }
              return `
                <div class="gf-match">
                  <span class="gf-num">${esc(item.m.matchNumber)}</span>
                  <span class="gf-teams"><strong>${esc(item.m.teamA.name)}</strong> vs <strong>${esc(item.m.teamB.name)}</strong> <span class="muted">(${esc(item.label)})</span></span>
                  <span class="gf-res">${esc(item.m.resultText || item.m.status)}</span>
                </div>`
            })
            .join("")}
        </div>
      </div>
    </div>
  `
}

function renderCustomStandingsSections(cf: CustomFixtureState): string {
  const renderRound = (
    heading: string,
    groups: CustomFixtureState["round1"]["groups"],
  ) => {
    if (groups.length === 0) return ""
    return `
      <h3>${esc(heading)}</h3>
      <div class="grid-2">
        ${groups
          .map((group) => {
            const rows: PublicTournamentStandingRow[] = group.standings.map((r, idx) => {
              const slotIdx = group.slots.findIndex((s) => s?.id === r.teamId)
              const slotPrefix = slotIdx >= 0 ? `[${group.groupCode}${slotIdx + 1}] ` : ""
              return {
                teamId: r.teamId,
                teamName: `${slotPrefix}${r.teamName}`,
                played: r.played,
                won: r.won,
                lost: r.lost,
                tied: r.tied,
                noResult: r.noResult,
                points: r.points,
                nrr: Number.isFinite(Number(r.nrr)) ? Number(r.nrr) : 0,
                position: idx + 1,
              }
            })
            return `
              <div>
                <h3>Group ${esc(group.groupCode)}</h3>
                ${renderStandingsTable(rows)}
              </div>`
          })
          .join("")}
      </div>`
  }

  const r2Html = renderRound("Round 2 Standings", cf.round2.groups)
  const r1Html = renderRound("Round 1 Standings", cf.round1.groups)
  return `${r2Html}${r1Html}` || `<p class="muted">No custom fixture groups configured yet.</p>`
}

export async function downloadTournamentReport(
  tournamentSlug: string,
  knockout?: ReportKnockoutData | null,
  customFirstRound?: CustomKnockoutPair[],
): Promise<void> {
  const [detail, customFixture] = await Promise.all([
    apiFetch<PublicTournamentDetail>(
      `/tournaments/${encodeURIComponent(tournamentSlug)}`,
    ),
    apiFetch<CustomFixtureState>(
      `/tournaments/${encodeURIComponent(tournamentSlug)}/custom-fixture`,
    ).catch(() => null),
  ])

  const isCustomMode = customFixture?.fixtureMode === "CUSTOM"
  const matches = detail.matches ?? []
  const completedCount = matches.filter((m) => m.status === "COMPLETED").length
  const finalMatch = matches.find((m) => m.stage === "FINAL" && m.winner)
  const champion = isCustomMode
    ? customFixture.round3.champion?.name ?? finalMatch?.winner?.name ?? null
    : finalMatch?.winner?.name ?? null
  const topBatters = (detail.stats?.topRunScorers ?? []).map((r) => ({
    name: r.name,
    value: r.runs,
  }))
  const topBowlers = (detail.stats?.topWicketTakers ?? []).map((r) => ({
    name: r.name,
    value: r.wickets,
  }))

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(detail.name)} — Tournament Report</title>
  <style>
    :root { --primary:#15803d; --accent:#16a34a; --bg:#f8fafc; --card:#ffffff; --border:#e2e8f0; --text:#0f172a; --muted:#64748b; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif; background:var(--bg); color:var(--text); line-height:1.45; }
    .wrap { max-width:1120px; margin:0 auto; padding:24px 18px 48px; }
    .toolbar { display:flex; justify-content:flex-end; gap:10px; margin-bottom:14px; }
    .btn { background:var(--primary); color:#fff; border:none; border-radius:8px; padding:9px 16px; font-weight:600; cursor:pointer; font-size:13px; }
    .btn:hover { background:#166534; }
    .hero { background:linear-gradient(135deg,#052e16 0%,#15803d 65%,#22c55e 100%); color:#fff; border-radius:16px; padding:26px 28px; margin-bottom:20px; }
    .hero .eyebrow { font-size:11px; text-transform:uppercase; letter-spacing:0.14em; opacity:0.85; font-weight:700; }
    .hero h1 { margin:6px 0 8px; font-size:28px; line-height:1.15; }
    .hero .meta { display:flex; flex-wrap:wrap; gap:14px; font-size:13px; opacity:0.92; }
    .champ-banner { margin-top:14px; display:inline-flex; align-items:center; gap:8px; background:rgba(255,255,255,0.16); padding:7px 14px; border-radius:999px; font-weight:700; font-size:14px; }
    .kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px; margin-bottom:22px; }
    .kpi { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:14px 16px; }
    .kpi .v { font-size:24px; font-weight:800; color:var(--primary); }
    .kpi .l { font-size:12px; color:var(--muted); margin-top:2px; }
    section { background:var(--card); border:1px solid var(--border); border-radius:14px; padding:18px 20px; margin-bottom:18px; page-break-inside:avoid; }
    h2 { margin:0 0 12px; font-size:17px; border-bottom:1px solid var(--border); padding-bottom:8px; }
    h3 { margin:0 0 8px; font-size:14px; color:var(--primary); }
    .grid-2 { display:grid; grid-template-columns:repeat(auto-fit,minmax(320px,1fr)); gap:16px; }
    table { width:100%; border-collapse:collapse; font-size:12.5px; }
    th, td { padding:7px 8px; border-bottom:1px solid var(--border); text-align:left; }
    th { font-size:11px; text-transform:uppercase; letter-spacing:0.05em; color:var(--muted); background:#f8fafc; }
    .num { text-align:right; font-variant-numeric:tabular-nums; }
    .qual-row td:first-child { font-weight:700; color:var(--primary); }
    .muted { color:var(--muted); font-size:13px; margin:4px 0; }
    .bracket { display:flex; gap:10px; overflow-x:auto; padding:8px 2px; align-items:stretch; }
    .bracket-col { min-width:215px; flex:1; display:flex; flex-direction:column; gap:10px; }
    .bracket-arrow { display:flex; align-items:center; justify-content:center; color:#16a34a; font-size:20px; font-weight:800; padding-top:26px; }
    .bracket-stage { font-size:11px; font-weight:800; text-transform:uppercase; letter-spacing:0.08em; color:var(--primary); text-align:center; background:#f0fdf4; border:1px solid #bbf7d0; border-radius:999px; padding:4px 10px; }
    .bracket-matches { flex:1; display:flex; flex-direction:column; justify-content:space-around; gap:12px; }
    .bracket-card { border:1px solid var(--border); border-radius:10px; overflow:hidden; background:#fff; box-shadow:0 1px 2px rgba(0,0,0,0.04); }
    .bracket-projected { border-style:dashed; border-color:#86efac; background:#fcfffd; }
    .b-title { background:#f0fdf4; color:#166534; font-size:10.5px; font-weight:800; text-transform:uppercase; letter-spacing:0.06em; padding:4px 10px; border-bottom:1px solid #dcfce7; }
    .b-team { display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; font-size:12.5px; font-weight:600; border-bottom:1px solid var(--border); }
    .b-team:last-of-type { border-bottom:none; }
    .b-sub { font-size:11px; font-weight:400; color:var(--muted); margin-top:1px; }
    .b-win { background:#f0fdf4; font-weight:700; color:#14532d; }
    .b-score { font-variant-numeric:tabular-nums; color:var(--muted); font-size:11.5px; }
    .b-meta { background:#f8fafc; font-size:11px; color:var(--muted); padding:4px 10px; border-top:1px solid var(--border); }
    .group-flow-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(290px,1fr)); gap:14px; }
    .group-flow-card { border:1px solid var(--border); border-radius:12px; overflow:hidden; background:#fff; }
    .gf-head { display:flex; justify-content:space-between; align-items:center; padding:9px 12px; background:#f0fdf4; border-bottom:1px solid #bbf7d0; font-weight:700; font-size:13px; color:#14532d; }
    .gf-head span:last-child { font-size:11px; font-weight:600; color:#166534; }
    .gf-teams-list { display:flex; flex-wrap:wrap; gap:6px; padding:8px 12px; background:#f8fafc; border-bottom:1px solid var(--border); }
    .gf-chip { font-size:11px; font-weight:600; background:#fff; border:1px solid var(--border); border-radius:999px; padding:2px 8px; }
    .gf-matches { display:flex; flex-direction:column; }
    .gf-match { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:6px; padding:7px 12px; border-bottom:1px solid var(--border); font-size:12px; }
    .gf-match:last-child { border-bottom:none; }
    .gf-num { font-size:10.5px; font-weight:800; color:var(--primary); background:#f0fdf4; border-radius:6px; padding:2px 6px; }
    .gf-teams { flex:1; min-width:140px; }
    .gf-res { font-size:11px; color:var(--muted); }
    .flow-divider { text-align:center; margin:14px 0; font-size:12px; font-weight:700; color:var(--primary); letter-spacing:0.04em; text-transform:uppercase; }
    .champion-col { justify-content:center; }
    .champion-card { border:2px solid #eab308; background:#fefce8; border-radius:12px; padding:18px 12px; text-align:center; }
    .trophy { font-size:28px; }
    .champ-name { font-weight:800; font-size:16px; margin-top:4px; color:#854d0e; }
    .leaders { display:flex; flex-direction:column; gap:10px; }
    .leader-head { display:flex; justify-content:space-between; font-size:13px; margin-bottom:4px; }
    .bar-track { height:8px; background:#e2e8f0; border-radius:999px; overflow:hidden; }
    .bar-fill { height:100%; border-radius:999px; }
    .pills { display:flex; flex-wrap:wrap; gap:8px; }
    .pill { display:inline-flex; align-items:center; gap:6px; border:1px solid var(--border); border-radius:999px; padding:4px 10px; font-size:12px; background:#fff; }
    .dot { width:8px; height:8px; border-radius:999px; display:inline-block; }
    footer { text-align:center; color:var(--muted); font-size:11.5px; margin-top:20px; }
    @media print {
      body { background:#fff; }
      .toolbar { display:none; }
      .wrap { max-width:none; padding:0; }
      section { box-shadow:none; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="toolbar">
      <button class="btn" onclick="window.print()">Print / Save as PDF</button>
    </div>

    <div class="hero">
      <div class="eyebrow">Step Up Unity Sports · Official Tournament Report</div>
      <h1>${esc(detail.name)}</h1>
      <div class="meta">
        <span>Venue: ${esc(detail.venue)}</span>
        <span>Dates: ${fmtDate(detail.startDate)}${detail.endDate ? ` – ${fmtDate(detail.endDate)}` : ""}</span>
        <span>Format: ${detail.oversPerInnings} overs · ${detail.playersPerSide} per side</span>
        <span>Status: ${esc(detail.status)}</span>
      </div>
      ${champion ? `<div class="champ-banner">&#127942; Champion: ${esc(champion)}</div>` : ""}
    </div>

    <div class="kpis">
      <div class="kpi"><div class="v">${detail.teams.length}</div><div class="l">Teams</div></div>
      <div class="kpi"><div class="v">${
        isCustomMode
          ? customFixture.round1.groups.length
          : detail.groups?.length ?? 0
      }</div><div class="l">Groups</div></div>
      <div class="kpi"><div class="v">${completedCount} / ${matches.length}</div><div class="l">Matches Completed</div></div>
      <div class="kpi"><div class="v">${
        isCustomMode
          ? "My Own Fixture"
          : detail.knockoutTeams > 0
            ? `Top ${detail.knockoutTeams}`
            : "League"
      }</div><div class="l">Fixture Format</div></div>
    </div>

    <section>
      <h2>Tournament Flow &amp; Progression Chart</h2>
      ${
        isCustomMode
          ? renderCustomFixtureFlow(customFixture)
          : `<h3>1. Group Stage Draw &amp; Round-Robin Matches</h3>
             ${renderGroupFlowChart(detail, matches)}
             ${
               (knockout?.size || detail.knockoutTeams || 0) > 0
                 ? `<div class="flow-divider">&#8595; Top teams advance to Knockout Stage &#8595;</div>
                    <h3>2. Knockout Bracket (${esc(
                      (knockout?.size || detail.knockoutTeams) === 2
                        ? "Final"
                        : (knockout?.size || detail.knockoutTeams) === 4
                          ? "Semi-Finals → Final"
                          : (knockout?.size || detail.knockoutTeams) === 8
                            ? "Quarter-Finals → Semi-Finals → Final"
                            : "Round of 16 → Final",
                    )})</h3>
                    ${renderBracket(detail, knockout, matches, customFirstRound)}`
                 : ""
             }`
      }
    </section>

    <section>
      <h2>Group Stage &amp; Points Tables</h2>
      ${
        isCustomMode
          ? renderCustomStandingsSections(customFixture)
          : detail.groups && detail.groups.length > 0
            ? `<div class="grid-2">${detail.groups
                .map(
                  (group) => `
                <div>
                  <h3>${esc(group.name)}</h3>
                  ${renderStandingsTable(group.standings ?? [])}
                </div>`,
                )
                .join("")}</div>`
            : renderStandingsTable(detail.standings ?? [])
      }
    </section>

    <section>
      <h2>Top Performers</h2>
      <div class="grid-2">
        <div>
          <h3>Most Runs</h3>
          ${renderLeaderList(topBatters, "runs", "#16a34a")}
        </div>
        <div>
          <h3>Most Wickets</h3>
          ${renderLeaderList(topBowlers, "wkts", "#2563eb")}
        </div>
      </div>
    </section>

    <section>
      <h2>All Fixtures &amp; Results (${matches.length})</h2>
      ${
        matches.length === 0
          ? `<p class="muted">No fixtures scheduled.</p>`
          : `
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Stage / Group</th>
              <th>When</th>
              <th>Matchup</th>
              <th>Scores</th>
              <th>Result / Status</th>
            </tr>
          </thead>
          <tbody>
            ${matches
              .map(
                (m, idx) => `
              <tr>
                <td>${idx + 1}</td>
                <td>${esc(STAGE_LABELS[m.stage] ?? m.stage)}${m.group ? ` · ${esc(m.group.name)}` : ""}${m.round ? ` (R${m.round})` : ""}</td>
                <td>${fmtDateTime(m.scheduledAt)}</td>
                <td><strong>${esc(m.teamA.name)}</strong> vs <strong>${esc(m.teamB.name)}</strong></td>
                <td>${esc(teamScore(m, m.teamA.id))} | ${esc(teamScore(m, m.teamB.id))}</td>
                <td>${esc(m.resultNote || (m.winner ? `${m.winner.name} won` : m.status))}</td>
              </tr>`,
              )
              .join("")}
          </tbody>
        </table>`
      }
    </section>

    <section>
      <h2>Participating Teams (${detail.teams.length})</h2>
      <div class="pills">
        ${detail.teams
          .map(
            (team) => `
          <span class="pill">
            <span class="dot" style="background:${esc(team.colorHex || "#22c55e")}"></span>
            <strong>${esc(team.name)}</strong>${team.shortName ? ` (${esc(team.shortName)})` : ""}
          </span>`,
          )
          .join("")}
      </div>
    </section>

    <footer>Generated by Step Up Unity Sports on ${new Date().toLocaleString()}</footer>
  </div>
</body>
</html>`

  const blob = new Blob([html], { type: "text/html;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `${detail.slug || "tournament"}-report.html`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 5000)
}
