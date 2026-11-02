import { Link } from "react-router-dom"
import { CheckCircle2, AlertTriangle, Trophy, RotateCcw, LayoutDashboard } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  activeBatters,
  activeBowlers,
  battingTeams,
  inningsTotals,
  playerOfMatchOptions,
  type CompletedMatch,
  type Draft,
  type Fixture,
  type Innings,
  type Issue,
  type MatchResult,
} from "@/data/scoring"

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`
}

function ScoreSummary({
  label,
  team,
  innings,
  highlight,
}: {
  label: string
  team: string
  innings: Innings
  highlight?: boolean
}) {
  const totals = inningsTotals(innings)
  return (
    <Card className={highlight ? "border-primary/40" : undefined}>
      <CardContent className="p-4 sm:p-5">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </span>
          <Badge variant="outline" className="max-w-[55%] truncate">
            {team}
          </Badge>
        </div>
        <div className="text-3xl font-bold tabular-nums">
          {totals.runs}
          <span className="text-xl text-muted-foreground">/{totals.wickets}</span>
        </div>
        <div className="mt-1 text-xs text-muted-foreground">
          {totals.overs} overs · {plural(totals.batters, "batter")} ·{" "}
          {plural(totals.bowlers, "bowler")}
        </div>
      </CardContent>
    </Card>
  )
}

function InningsHighlights({ team, innings }: { team: string; innings: Innings }) {
  const batting = [...activeBatters(innings)].sort((a, b) => b.runs - a.runs).slice(0, 3)
  const bowling = [...activeBowlers(innings)]
    .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)
    .slice(0, 3)

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{team}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 pt-2 text-sm">
        <div>
          <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Top batting
          </div>
          {batting.length === 0 ? (
            <p className="text-xs text-muted-foreground">No batting entered.</p>
          ) : (
            <ul className="space-y-1">
              {batting.map((entry) => (
                <li key={entry.id} className="flex justify-between gap-2">
                  <span className="truncate">{entry.player || "Unnamed"}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {entry.runs} ({entry.balls})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <div className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Top bowling
          </div>
          {bowling.length === 0 ? (
            <p className="text-xs text-muted-foreground">No bowling entered.</p>
          ) : (
            <ul className="space-y-1">
              {bowling.map((entry) => (
                <li key={entry.id} className="flex justify-between gap-2">
                  <span className="truncate">{entry.player || "Unnamed"}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {entry.wickets}/{entry.runs} ({entry.overs})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

interface ReviewStepProps {
  fixture: Fixture
  draft: Draft
  result: MatchResult
  issues: Issue[]
  ready: boolean
  onPlayerOfMatchChange: (name: string) => void
}

export function ReviewStep({
  fixture,
  draft,
  result,
  issues,
  ready,
  onPlayerOfMatchChange,
}: ReviewStepProps) {
  const [firstTeam, secondTeam] = battingTeams(fixture, draft.setup)
  const options = playerOfMatchOptions(draft.innings)
  const pom = draft.playerOfMatch || options[0] || ""

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold">Review & finalize</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Check both innings, then publish the result.
        </p>
      </div>

      <div className="rounded-xl border border-primary/30 bg-primary/10 p-4">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-primary">
          <Trophy className="h-4 w-4" />
          {ready ? "Derived result" : "Result preview"}
        </div>
        <div className="mt-1 text-xl font-bold text-primary sm:text-2xl">{result.text}</div>
        {!ready ? (
          <div className="mt-1 text-xs text-muted-foreground">
            Finish both innings to publish this result.
          </div>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <ScoreSummary
          label="1st innings"
          team={firstTeam}
          innings={draft.innings[0]}
          highlight={ready && result.winner === firstTeam}
        />
        <ScoreSummary
          label="2nd innings"
          team={secondTeam}
          innings={draft.innings[1]}
          highlight={ready && result.winner === secondTeam}
        />
      </div>

      {issues.length > 0 ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-destructive">
            <AlertTriangle className="h-4 w-4" />
            {issues.length} scorecard issue{issues.length === 1 ? "" : "s"} to fix
          </div>
          <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-destructive">
            {issues.slice(0, 6).map((issue, index) => (
              <li key={`${issue.id}-${index}`}>{issue.message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <InningsHighlights team={firstTeam} innings={draft.innings[0]} />
        <InningsHighlights team={secondTeam} innings={draft.innings[1]} />
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <label htmlFor="player-of-match" className="mb-2 block text-sm font-medium">
          Player of the match
        </label>
        <select
          id="player-of-match"
          value={pom}
          onChange={(event) => onPlayerOfMatchChange(event.target.value)}
          className="h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <option value="">Not decided</option>
          {options.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <p className="mt-2 text-xs text-muted-foreground">
          Optional — you can publish without a player of the match.
        </p>
      </div>

      <p className="text-xs text-muted-foreground">
        Finalizing locks this scorecard and saves the result. You can reopen it later if a
        correction is needed.
      </p>
    </div>
  )
}

interface CompletedViewProps {
  fixture: Fixture
  match: CompletedMatch
  onReopen: () => void
  onStartNew: () => void
  publicMatchId?: string
}

export function CompletedView({
  fixture,
  match,
  onReopen,
  onStartNew,
  publicMatchId,
}: CompletedViewProps) {
  const [firstTeam, secondTeam] = battingTeams(fixture, match.setup)
  const first = inningsTotals(match.innings[0])
  const second = inningsTotals(match.innings[1])
  const publicScorecardUrl = publicMatchId ?? fixture.id

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
        <h2 className="mt-2 text-xl font-bold sm:text-2xl">Scorecard finalized</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Saved at{" "}
          {new Date(match.completedAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
          .
        </p>
        <div className="mt-4 rounded-xl bg-background/60 px-4 py-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Result
          </div>
          <div className="mt-0.5 text-lg font-bold text-emerald-300 sm:text-xl">
            {match.result}
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">{firstTeam}</div>
            <div className="text-2xl font-bold tabular-nums">
              {first.runs}/{first.wickets}
            </div>
            <div className="text-xs text-muted-foreground">{first.overs} overs</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">{secondTeam}</div>
            <div className="text-2xl font-bold tabular-nums">
              {second.runs}/{second.wickets}
            </div>
            <div className="text-xs text-muted-foreground">{second.overs} overs</div>
          </CardContent>
        </Card>
      </div>

      {match.playerOfMatch ? (
        <div className="rounded-xl border border-border bg-card p-4 text-sm">
          <span className="text-muted-foreground">Player of the match: </span>
          <span className="font-semibold">{match.playerOfMatch}</span>
        </div>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2">
        <Button asChild className="h-12">
          <Link to="/admin/dashboard">
            <LayoutDashboard className="mr-2 h-4 w-4" />
            Back to dashboard
          </Link>
        </Button>
        <Button variant="outline" asChild className="h-12">
          <Link to={`/matches/${publicScorecardUrl}`}>View public scorecard</Link>
        </Button>
        <Button variant="outline" onClick={onReopen} className="h-12">
          <RotateCcw className="mr-2 h-4 w-4" />
          Reopen scorecard
        </Button>
        <Button variant="ghost" onClick={onStartNew} className="h-12">
          Start a new scorecard
        </Button>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        This scorecard is saved until you start a new one.
      </p>
    </div>
  )
}
