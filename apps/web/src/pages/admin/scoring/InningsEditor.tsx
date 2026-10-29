import { useEffect, useMemo, useRef, useState } from "react"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  BatterRowCard,
  BowlerRowCard,
  ExtrasPanel,
} from "@/components/admin/ScorecardRows"
import {
  activeBatters,
  activeBowlers,
  createBattingEntry,
  createBowlingEntry,
  extrasTotal,
  inningsTotals,
  nextSquadName,
  type Innings,
  type Issue,
  type MatchSetup,
} from "@/data/scoring"
import { players } from "@/data/players"

type EditorTab = "batting" | "bowling" | "extras"

interface InningsEditorProps {
  innings: Innings
  onChange: (innings: Innings) => void
  battingTeam: string
  bowlingTeam: string
  setup: MatchSetup
  issues: Issue[]
  showIssues: boolean
  title: string
  subtitle: string
}

const allPlayerNames = players.map((player) => player.name)

export function InningsEditor({
  innings,
  onChange,
  battingTeam,
  bowlingTeam,
  setup,
  issues,
  showIssues,
  title,
  subtitle,
}: InningsEditorProps) {
  const [tab, setTab] = useState<EditorTab>("batting")
  const [expandedId, setExpandedId] = useState<string | null>(
    innings.batting[0]?.id ?? null,
  )
  const shouldScroll = useRef(false)

  useEffect(() => {
    if (!shouldScroll.current || !expandedId) return
    shouldScroll.current = false
    const row = document.querySelector(`[data-row-id="${expandedId}"]`)
    row?.scrollIntoView({ behavior: "smooth", block: "center" })
  }, [expandedId, tab])

  const totals = useMemo(() => inningsTotals(innings), [innings])
  const batters = activeBatters(innings)
  const bowlers = activeBowlers(innings)
  const extras = extrasTotal(innings.extras)
  const runRate =
    totals.balls > 0 ? ((totals.runs / totals.balls) * 6).toFixed(2) : "0.00"

  const battingListId = `batting-players-${battingTeam.replace(/\W+/g, "-")}`
  const bowlingListId = `bowling-players-${bowlingTeam.replace(/\W+/g, "-")}`

  const issuesFor = (id: string) => issues.filter((issue) => issue.id === id)
  const inningsIssues = issues.filter((issue) => issue.id === "innings")

  const updateBatter = (id: string, patch: Partial<Innings["batting"][number]>) => {
    onChange({
      ...innings,
      batting: innings.batting.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
    })
  }

  const addBatter = () => {
    const entry = createBattingEntry(
      nextSquadName(
        battingTeam,
        innings.batting.map((row) => row.player),
      ),
    )
    onChange({ ...innings, batting: [...innings.batting, entry] })
    shouldScroll.current = true
    setExpandedId(entry.id)
    setTab("batting")
  }

  const removeBatter = (id: string) => {
    const next = innings.batting.filter((entry) => entry.id !== id)
    onChange({ ...innings, batting: next.length > 0 ? next : [createBattingEntry()] })
    if (expandedId === id) setExpandedId(next[0]?.id ?? null)
  }

  const updateBowler = (id: string, patch: Partial<Innings["bowling"][number]>) => {
    onChange({
      ...innings,
      bowling: innings.bowling.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
    })
  }

  const addBowler = () => {
    const entry = createBowlingEntry(
      nextSquadName(
        bowlingTeam,
        innings.bowling.map((row) => row.player),
      ),
    )
    onChange({ ...innings, bowling: [...innings.bowling, entry] })
    shouldScroll.current = true
    setExpandedId(entry.id)
    setTab("bowling")
  }

  const removeBowler = (id: string) => {
    const next = innings.bowling.filter((entry) => entry.id !== id)
    onChange({ ...innings, bowling: next.length > 0 ? next : [createBowlingEntry()] })
    if (expandedId === id) setExpandedId(next[0]?.id ?? null)
  }

  return (
    <div className="space-y-4">
      <datalist id={battingListId}>
        {[...new Set([...allPlayerNames, ...innings.batting.map((row) => row.player)])]
          .filter(Boolean)
          .map((name) => (
            <option key={name} value={name} />
          ))}
      </datalist>
      <datalist id={bowlingListId}>
        {[...new Set([...allPlayerNames, ...innings.bowling.map((row) => row.player)])]
          .filter(Boolean)
          .map((name) => (
            <option key={name} value={name} />
          ))}
      </datalist>

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-bold">{title}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
        </div>
      </div>

      {/* Live innings summary */}
      <div className="sticky top-14 z-10 -mx-4 border-y border-border/60 bg-background/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:rounded-xl sm:border sm:bg-card sm:px-5">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              {battingTeam}
            </div>
            <div className="text-3xl font-bold tabular-nums leading-tight">
              {totals.runs}
              <span className="text-xl text-muted-foreground">/{totals.wickets}</span>
            </div>
          </div>
          <div className="flex gap-4 text-right text-xs text-muted-foreground">
            <div>
              <div className="text-sm font-semibold text-foreground tabular-nums">{totals.overs}</div>
              overs
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground tabular-nums">+{totals.extras}</div>
              extras
            </div>
            <div>
              <div className="text-sm font-semibold text-foreground tabular-nums">{runRate}</div>
              run rate
            </div>
          </div>
        </div>
        {showIssues && inningsIssues.length > 0 ? (
          <p className="mt-2 text-xs text-destructive">{inningsIssues[0]?.message}</p>
        ) : null}
      </div>

      {/* Segmented control */}
      <div
        role="tablist"
        aria-label={`${title} sections`}
        className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1"
      >
        {[
          { id: "batting" as const, label: "Batting", count: batters.length },
          { id: "bowling" as const, label: "Bowling", count: bowlers.length },
          { id: "extras" as const, label: "Extras", count: extras },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={cn(
              "flex h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors",
              tab === item.id
                ? "bg-background text-foreground shadow"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
            <span
              className={cn(
                "rounded-full px-1.5 text-[11px] tabular-nums",
                tab === item.id ? "bg-primary/10 text-primary" : "bg-background/60",
              )}
            >
              {item.count}
            </span>
          </button>
        ))}
      </div>

      {tab === "batting" ? (
        <div className="space-y-3">
          {innings.batting.map((entry, index) => (
            <BatterRowCard
              key={entry.id}
              entry={entry}
              index={index}
              expanded={expandedId === entry.id}
              onToggle={() => setExpandedId(expandedId === entry.id ? null : entry.id)}
              onChange={(patch) => updateBatter(entry.id, patch)}
              onRemove={() => removeBatter(entry.id)}
              canRemove={innings.batting.length > 1}
              battingListId={battingListId}
              bowlingListId={bowlingListId}
              issues={issuesFor(entry.id)}
              showIssues={showIssues}
            />
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={addBatter}
            className="h-12 w-full border-dashed"
          >
            <Plus className="mr-2 h-4 w-4" />
            Add batter
          </Button>
        </div>
      ) : null}

      {tab === "bowling" ? (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Bowling figures for {bowlingTeam}. Add each bowler who bowled.
          </p>
          {innings.bowling.map((entry, index) => (
            <BowlerRowCard
              key={entry.id}
              entry={entry}
              index={index}
              expanded={expandedId === entry.id}
              onToggle={() => setExpandedId(expandedId === entry.id ? null : entry.id)}
              onChange={(patch) => updateBowler(entry.id, patch)}
              onRemove={() => removeBowler(entry.id)}
              canRemove={innings.bowling.length > 1}
              bowlingListId={bowlingListId}
              issues={issuesFor(entry.id)}
              showIssues={showIssues}
            />
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={addBowler}
            className="h-12 w-full border-dashed"
          >
            <Plus className="mr-2 h-4 w-4" />
            Add bowler
          </Button>
        </div>
      ) : null}

      {tab === "extras" ? (
        <ExtrasPanel
          extras={innings.extras}
          onChange={(patch) =>
            onChange({ ...innings, extras: { ...innings.extras, ...patch } })
          }
          showIssues={showIssues}
          issues={issuesFor("extras")}
        />
      ) : null}

      <div className="rounded-lg border border-border/60 bg-accent/20 p-3 text-xs text-muted-foreground">
        {setup.oversLimit} overs per side · {setup.playersPerSide} players per side. Tap a batter or
        bowler row to edit.
      </div>
    </div>
  )
}
