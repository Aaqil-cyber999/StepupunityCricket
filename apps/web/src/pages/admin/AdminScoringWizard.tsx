import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PlayerLink } from "@/components/PlayerLink"
import { ArrowLeft, ArrowRight, Check, AlertTriangle, Trophy, Users, ClipboardList, Save } from "lucide-react"
import { cn } from "@/lib/utils"

type Step = 0 | 1 | 2 | 3 | 4

const steps = [
  { id: 0, name: "Match", icon: Trophy },
  { id: 1, name: "Lineups", icon: Users },
  { id: 2, name: "1st innings", icon: ClipboardList },
  { id: 3, name: "2nd innings", icon: ClipboardList },
  { id: 4, name: "Review", icon: Check },
]

export function AdminScoringWizard() {
  const [step, setStep] = useState<Step>(0)
  const [battingRows, setBattingRows] = useState([
    { player: "Rahul Sharma", runs: 64, balls: 42, fours: 6, sixes: 3, dismissal: "CAUGHT", bowler: "Sanjay Verma" },
    { player: "Karan Mehta", runs: 32, balls: 28, fours: 3, sixes: 1, dismissal: "BOWLED", bowler: "Amit Reddy" },
    { player: "Arjun Patel", runs: 28, balls: 21, fours: 2, sixes: 1, dismissal: "RUN_OUT", bowler: "" },
    { player: "Vikram Singh", runs: 21, balls: 17, fours: 1, sixes: 1, dismissal: "CAUGHT", bowler: "Deepak Joshi" },
    { player: "Amit Reddy", runs: 18, balls: 9, fours: 1, sixes: 1, dismissal: "NOT_OUT", bowler: "" },
  ])

  const totals = useMemo(() => {
    const runs = battingRows.reduce((s, r) => s + r.runs, 0) + 15
    const wickets = battingRows.filter((r) => r.dismissal !== "NOT_OUT").length
    const balls = battingRows.reduce((s, r) => s + r.balls, 0)
    return { runs, wickets, balls, overs: `${Math.floor(balls / 6)}.${balls % 6}` }
  }, [battingRows])

  const updateRow = (idx: number, key: string, value: string | number) => {
    setBattingRows((rows) => rows.map((r, i) => (i === idx ? { ...r, [key]: value } : r)))
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
              <ClipboardList className="h-5 w-5 text-primary" />
            </div>
            <span className="text-lg font-semibold">Scorecard Entry</span>
          </div>
          <Button variant="ghost" asChild>
            <Link to="/admin/dashboard">Exit</Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Step indicator */}
        <div className="mb-8 flex items-center justify-between overflow-x-auto pb-2">
          {steps.map((s, i) => {
            const Icon = s.icon
            const active = step === s.id
            const done = step > s.id
            return (
              <div key={s.id} className="flex flex-1 items-center">
                <button
                  onClick={() => setStep(s.id as Step)}
                  className="flex flex-col items-center gap-2 px-2"
                >
                  <div
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-full border text-sm transition-colors",
                      active && "border-primary bg-primary text-primary-foreground",
                      done && "border-primary/40 bg-primary/10 text-primary",
                      !active && !done && "border-border bg-secondary text-muted-foreground"
                    )}
                  >
                    {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                  </div>
                  <span
                    className={cn(
                      "whitespace-nowrap text-xs",
                      active ? "font-semibold text-foreground" : "text-muted-foreground"
                    )}
                  >
                    {s.name}
                  </span>
                </button>
                {i < steps.length - 1 && (
                  <div className={cn("mx-1 h-px flex-1", step > s.id ? "bg-primary/40" : "bg-border")} />
                )}
              </div>
            )
          })}
        </div>

        {step === 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Match details</CardTitle>
              <CardDescription>Select the fixture and confirm playing conditions</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-2 block text-sm font-medium">Fixture</label>
                <div className="rounded-lg border border-border bg-secondary px-3 py-2 text-sm">
                  Warriors CC vs Lions CC — Step Up Unity Summer League 2026
                </div>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium">Overs per innings</label>
                <Input defaultValue="20" type="number" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium">Players per side</label>
                <Input defaultValue="11" type="number" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium">Toss winner</label>
                <div className="rounded-lg border border-border bg-secondary px-3 py-2 text-sm">Warriors CC</div>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium">Elected to</label>
                <div className="rounded-lg border border-border bg-secondary px-3 py-2 text-sm">Bat</div>
              </div>
            </CardContent>
          </Card>
        )}

        {step === 1 && (
          <Card>
            <CardHeader>
              <CardTitle>Playing XIs</CardTitle>
              <CardDescription>Confirm lineups, captain and wicketkeeper</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 sm:grid-cols-2">
              {["Warriors CC", "Lions CC"].map((team) => (
                <div key={team}>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-semibold">{team}</h3>
                    <Badge variant="outline">11 players</Badge>
                  </div>
                  <div className="space-y-2">
                    {["Player One", "Player Two", "Player Three", "Player Four", "Player Five"].map((p, i) => (
                      <div
                        key={p}
                        className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm"
                      >
                        <span>{p}</span>
                        <div className="flex gap-1">
                          {i === 0 && <Badge variant="secondary">C</Badge>}
                          {i === 1 && <Badge variant="secondary">WK</Badge>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {(step === 2 || step === 3) && (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>{step === 2 ? "1st innings" : "2nd innings"} batting</CardTitle>
                  <CardDescription>Enter each batter's scorecard line</CardDescription>
                </div>
                <div className="rounded-lg bg-primary/10 px-3 py-2 text-sm">
                  <span className="font-bold text-primary">{totals.runs}/{totals.wickets}</span>
                  <span className="ml-1 text-muted-foreground">({totals.overs} ov)</span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0 sm:p-6">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[130px]">Batter</TableHead>
                      <TableHead>Runs</TableHead>
                      <TableHead>Balls</TableHead>
                      <TableHead>4s</TableHead>
                      <TableHead>6s</TableHead>
                      <TableHead className="min-w-[120px]">Dismissal</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {battingRows.map((row, idx) => (
                      <TableRow key={row.player}>
                        <TableCell>
                          <PlayerLink name={row.player} />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={row.runs}
                            onChange={(e) => updateRow(idx, "runs", Number(e.target.value))}
                            className="h-8 w-16"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={row.balls}
                            onChange={(e) => updateRow(idx, "balls", Number(e.target.value))}
                            className="h-8 w-16"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={row.fours}
                            onChange={(e) => updateRow(idx, "fours", Number(e.target.value))}
                            className="h-8 w-14"
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            value={row.sixes}
                            onChange={(e) => updateRow(idx, "sixes", Number(e.target.value))}
                            className="h-8 w-14"
                          />
                        </TableCell>
                        <TableCell>
                          <select
                            className="h-8 w-full rounded-md border border-input bg-background px-2 text-sm"
                            value={row.dismissal}
                            onChange={(e) => updateRow(idx, "dismissal", e.target.value)}
                          >
                            <option value="NOT_OUT">Not out</option>
                            <option value="CAUGHT">Caught</option>
                            <option value="BOWLED">Bowled</option>
                            <option value="LBW">LBW</option>
                            <option value="RUN_OUT">Run out</option>
                            <option value="STUMPED">Stumped</option>
                            <option value="HIT_WICKET">Hit wicket</option>
                          </select>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="flex items-center gap-2 border-t border-border/50 px-6 py-3 text-sm text-amber-400">
                <AlertTriangle className="h-4 w-4" />
                Extras (15) are shown on the totals step; they are not editable per batter.
              </div>
            </CardContent>
          </Card>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Review & finalize</CardTitle>
                <CardDescription>Check the derived result before publishing</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg bg-primary/10 px-4 py-3">
                  <div className="text-sm text-muted-foreground">Derived result</div>
                  <div className="text-lg font-semibold text-primary">
                    Warriors CC won by 24 runs
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-border p-3">
                    <div className="text-xs text-muted-foreground">1st innings</div>
                    <div className="text-xl font-bold">178/8</div>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <div className="text-xs text-muted-foreground">2nd innings</div>
                    <div className="text-xl font-bold">154/9</div>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <div className="text-xs text-muted-foreground">Player of the match</div>
                    <div className="text-sm font-semibold"><PlayerLink name="Rahul Sharma" /></div>
                  </div>
                </div>
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
                  Finalizing locks entry and recomputes all statistics in a single transaction.
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between">
          <Button
            variant="outline"
            onClick={() => setStep((s) => (s > 0 ? ((s - 1) as Step) : s))}
            disabled={step === 0}
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          {step < 4 ? (
            <Button onClick={() => setStep((s) => ((s + 1) as Step))}>
              Next
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          ) : (
            <Button>
              <Save className="mr-2 h-4 w-4" />
              Finalize match
            </Button>
          )}
        </div>
      </main>
    </div>
  )
}
