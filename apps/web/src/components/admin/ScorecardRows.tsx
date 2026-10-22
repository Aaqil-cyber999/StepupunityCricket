import { ChevronDown, Trash2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { NumberField, OversField } from "@/components/admin/NumberField"
import {
  dismissalLabels,
  dismissalOptions,
  economy,
  extrasTotal,
  needsBowler,
  needsFielder,
  strikeRate,
  type BattingEntry,
  type BowlingEntry,
  type Extras,
  type Issue,
} from "@/data/scoring"

interface BatterRowCardProps {
  entry: BattingEntry
  index: number
  expanded: boolean
  onToggle: () => void
  onChange: (patch: Partial<BattingEntry>) => void
  onRemove: () => void
  canRemove: boolean
  battingListId: string
  bowlingListId: string
  issues: Issue[]
  showIssues: boolean
}

export function BatterRowCard({
  entry,
  index,
  expanded,
  onToggle,
  onChange,
  onRemove,
  canRemove,
  battingListId,
  bowlingListId,
  issues,
  showIssues,
}: BatterRowCardProps) {
  const isOut = entry.dismissal !== "NOT_OUT" && entry.dismissal !== "RETIRED"

  const quickAdd = (kind: "dot" | "1" | "4" | "6") => {
    if (kind === "dot") {
      onChange({ balls: entry.balls + 1 })
      return
    }
    const runs = kind === "1" ? 1 : kind === "4" ? 4 : 6
    onChange({
      runs: entry.runs + runs,
      balls: entry.balls + 1,
      fours: kind === "4" ? entry.fours + 1 : entry.fours,
      sixes: kind === "6" ? entry.sixes + 1 : entry.sixes,
    })
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border bg-card transition-colors",
        expanded ? "border-primary/40" : "border-border",
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full items-center gap-3 p-3.5 text-left hover:bg-accent/40 active:bg-accent/60 sm:p-4"
      >
        <span className="w-5 shrink-0 text-center text-sm font-bold text-muted-foreground">
          {index + 1}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">
            {entry.player.trim() || "New batter"}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            <span>{isOut ? dismissalLabels[entry.dismissal] : "Not out"}</span>
            {entry.bowler.trim() && isOut ? <span>b {entry.bowler}</span> : null}
            {entry.fielder.trim() && needsFielder(entry.dismissal) ? (
              <span>c {entry.fielder}</span>
            ) : null}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-lg font-bold tabular-nums">
            {entry.runs}
            <span className="text-sm font-normal text-muted-foreground"> ({entry.balls})</span>
          </span>
          <span className="block text-[11px] text-muted-foreground">
            SR {strikeRate(entry.runs, entry.balls)}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
            expanded && "rotate-180",
          )}
        />
      </button>

      {expanded ? (
        <div className="space-y-4 border-t border-border/60 p-3.5 sm:p-4">
          <div>
            <label
              htmlFor={`batter-${entry.id}`}
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              Batter
            </label>
            <input
              id={`batter-${entry.id}`}
              list={battingListId}
              value={entry.player}
              onChange={(event) => onChange({ player: event.target.value })}
              placeholder="Select or type a name"
              autoComplete="off"
              className="flex h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <NumberField
              label="Runs"
              value={entry.runs}
              onChange={(runs) => onChange({ runs })}
            />
            <NumberField
              label="Balls faced"
              value={entry.balls}
              onChange={(balls) => onChange({ balls })}
            />
            <NumberField
              label="Fours"
              value={entry.fours}
              onChange={(fours) => onChange({ fours })}
            />
            <NumberField
              label="Sixes"
              value={entry.sixes}
              onChange={(sixes) => onChange({ sixes })}
            />
          </div>

          <div>
            <div className="mb-1.5 text-xs font-medium text-muted-foreground">Quick add</div>
            <div className="flex flex-wrap gap-2">
              {[
                { label: "Dot", kind: "dot" as const },
                { label: "+1", kind: "1" as const },
                { label: "+4", kind: "4" as const },
                { label: "+6", kind: "6" as const },
              ].map(({ label, kind }) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => quickAdd(kind)}
                  className="h-9 min-w-11 rounded-full border border-border px-3 text-sm font-semibold tabular-nums transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary active:bg-primary/20"
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Adds one ball and the runs in one tap. Dot ball adds a ball only.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor={`dismissal-${entry.id}`}
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Dismissal
              </label>
              <select
                id={`dismissal-${entry.id}`}
                value={entry.dismissal}
                onChange={(event) =>
                  onChange({ dismissal: event.target.value as BattingEntry["dismissal"] })
                }
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                {dismissalOptions.map((kind) => (
                  <option key={kind} value={kind}>
                    {dismissalLabels[kind]}
                  </option>
                ))}
              </select>
            </div>

            {needsBowler(entry.dismissal) ? (
              <div>
                <label
                  htmlFor={`bowler-${entry.id}`}
                  className="mb-1.5 block text-xs font-medium text-muted-foreground"
                >
                  Bowler
                </label>
                <input
                  id={`bowler-${entry.id}`}
                  list={bowlingListId}
                  value={entry.bowler}
                  onChange={(event) => onChange({ bowler: event.target.value })}
                  placeholder="Who bowled it?"
                  autoComplete="off"
                  className="flex h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                />
              </div>
            ) : null}

            {needsFielder(entry.dismissal) ? (
              <div>
                <label
                  htmlFor={`fielder-${entry.id}`}
                  className="mb-1.5 block text-xs font-medium text-muted-foreground"
                >
                  {entry.dismissal === "STUMPED" ? "Wicketkeeper" : "Fielder"}
                </label>
                <input
                  id={`fielder-${entry.id}`}
                  list={bowlingListId}
                  value={entry.fielder}
                  onChange={(event) => onChange({ fielder: event.target.value })}
                  placeholder="Who fielded it?"
                  autoComplete="off"
                  className="flex h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                />
              </div>
            ) : null}
          </div>

          {showIssues && issues.length > 0 ? (
            <ul className="space-y-1 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {issues.map((issue) => (
                <li key={issue.message}>{issue.message}</li>
              ))}
            </ul>
          ) : null}

          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onRemove}
              disabled={!canRemove}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="mr-1.5 h-4 w-4" />
              Remove batter
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

interface BowlerRowCardProps {
  entry: BowlingEntry
  index: number
  expanded: boolean
  onToggle: () => void
  onChange: (patch: Partial<BowlingEntry>) => void
  onRemove: () => void
  canRemove: boolean
  bowlingListId: string
  issues: Issue[]
  showIssues: boolean
}

export function BowlerRowCard({
  entry,
  index,
  expanded,
  onToggle,
  onChange,
  onRemove,
  canRemove,
  bowlingListId,
  issues,
  showIssues,
}: BowlerRowCardProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border bg-card transition-colors",
        expanded ? "border-primary/40" : "border-border",
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full items-center gap-3 p-3.5 text-left hover:bg-accent/40 active:bg-accent/60 sm:p-4"
      >
        <span className="w-5 shrink-0 text-center text-sm font-bold text-muted-foreground">
          {index + 1}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">
            {entry.player.trim() || "New bowler"}
          </span>
          <span className="text-xs text-muted-foreground">
            {entry.overs} ov · {entry.maidens} m · econ {economy(entry.overs, entry.runs)}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-lg font-bold tabular-nums">
            {entry.wickets}
            <span className="text-sm font-normal text-muted-foreground">/{entry.runs}</span>
          </span>
          <span className="block text-[11px] text-muted-foreground">W/R</span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
            expanded && "rotate-180",
          )}
        />
      </button>

      {expanded ? (
        <div className="space-y-4 border-t border-border/60 p-3.5 sm:p-4">
          <div>
            <label
              htmlFor={`bowler-entry-${entry.id}`}
              className="mb-1.5 block text-xs font-medium text-muted-foreground"
            >
              Bowler
            </label>
            <input
              id={`bowler-entry-${entry.id}`}
              list={bowlingListId}
              value={entry.player}
              onChange={(event) => onChange({ player: event.target.value })}
              placeholder="Select or type a name"
              autoComplete="off"
              className="flex h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            />
          </div>

          <OversField
            value={entry.overs}
            onChange={(overs) => onChange({ overs })}
            extra={
              <span className="text-[11px] text-muted-foreground">
                {entry.overs} = {Math.floor((Number(entry.overs.split(".")[0]) || 0))} ov{" "}
                {Number(entry.overs.split(".")[1]) || 0} b
              </span>
            }
          />

          <div className="grid grid-cols-3 gap-3">
            <NumberField
              label="Maidens"
              value={entry.maidens}
              onChange={(maidens) => onChange({ maidens })}
            />
            <NumberField
              label="Runs"
              value={entry.runs}
              onChange={(runs) => onChange({ runs })}
            />
            <NumberField
              label="Wickets"
              value={entry.wickets}
              onChange={(wickets) => onChange({ wickets })}
              max={10}
            />
          </div>

          {showIssues && issues.length > 0 ? (
            <ul className="space-y-1 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {issues.map((issue) => (
                <li key={issue.message}>{issue.message}</li>
              ))}
            </ul>
          ) : null}

          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onRemove}
              disabled={!canRemove}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="mr-1.5 h-4 w-4" />
              Remove bowler
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

interface ExtrasPanelProps {
  extras: Extras
  onChange: (patch: Partial<Extras>) => void
  showIssues: boolean
  issues: Issue[]
}

export function ExtrasPanel({ extras, onChange, showIssues, issues }: ExtrasPanelProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-accent/30 p-3 text-sm text-muted-foreground">
        Extras are added to the team total and to the bowlers' runs — they are not part of any
        batter's score.
      </div>
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="Wides" value={extras.wides} onChange={(wides) => onChange({ wides })} />
        <NumberField
          label="No-balls"
          value={extras.noBalls}
          onChange={(noBalls) => onChange({ noBalls })}
        />
        <NumberField label="Byes" value={extras.byes} onChange={(byes) => onChange({ byes })} />
        <NumberField
          label="Leg byes"
          value={extras.legByes}
          onChange={(legByes) => onChange({ legByes })}
        />
      </div>
      <div className="flex items-center justify-between rounded-lg bg-primary/10 px-3 py-2.5 text-sm">
        <span className="text-muted-foreground">Total extras</span>
        <Badge variant="secondary" className="text-sm tabular-nums">
          {extrasTotal(extras)}
        </Badge>
      </div>
      {showIssues && issues.length > 0 ? (
        <ul className="space-y-1 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
          {issues.map((issue) => (
            <li key={issue.message}>{issue.message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
