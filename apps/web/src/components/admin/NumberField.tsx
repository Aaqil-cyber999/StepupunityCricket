import { useId, type ReactNode } from "react"
import { Minus, Plus } from "lucide-react"
import { cn } from "@/lib/utils"

interface NumberFieldProps {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  hint?: string
  error?: string
  disabled?: boolean
  className?: string
}

/**
 * Large, thumb-friendly numeric field. The +/- buttons are 44px so the control
 * works on a phone at the ground; the input keeps the native number keypad.
 */
export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  hint,
  error,
  disabled,
  className,
}: NumberFieldProps) {
  const id = useId()
  const clamp = (next: number) => Math.min(max, Math.max(min, next))

  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
          {label}
        </label>
        {hint ? <span className="text-[11px] text-muted-foreground">{hint}</span> : null}
      </div>
      <div
        className={cn(
          "flex items-stretch overflow-hidden rounded-lg border border-input bg-background",
          "focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background",
          error && "border-destructive",
          disabled && "opacity-60",
        )}
      >
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={disabled || value <= min}
          onClick={() => onChange(clamp(value - step))}
          className="flex h-11 w-11 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-accent active:bg-accent disabled:opacity-40"
        >
          <Minus className="h-4 w-4" />
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          pattern="[0-9]*"
          min={min}
          max={max}
          step={step}
          value={Number.isFinite(value) ? value : 0}
          disabled={disabled}
          onChange={(event) => {
            const parsed = Number.parseInt(event.target.value || "0", 10)
            onChange(clamp(Number.isNaN(parsed) ? 0 : parsed))
          }}
          className="h-11 w-full min-w-0 appearance-none border-x border-input bg-transparent text-center text-lg font-semibold tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={disabled || value >= max}
          onClick={() => onChange(clamp(value + step))}
          className="flex h-11 w-11 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-accent active:bg-accent disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
      {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
    </div>
  )
}

interface OversFieldProps {
  label?: string
  value: string
  onChange: (value: string) => void
  error?: string
  className?: string
  extra?: ReactNode
}

/**
 * Overs entry in cricket notation. The steppers move one legal ball at a time
 * (4.5 -> 5), which is much less error-prone on mobile than typing decimals.
 */
export function OversField({
  label = "Overs",
  value,
  onChange,
  error,
  className,
  extra,
}: OversFieldProps) {
  const id = useId()

  const nudge = (delta: number) => {
    const [whole = "0", part = "0"] = value.split(".")
    const balls = Math.max(0, (Number(whole) || 0) * 6 + Math.min(5, Number(part) || 0) + delta)
    onChange(`${Math.floor(balls / 6)}.${balls % 6}`)
  }

  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
          {label}
        </label>
        {extra}
      </div>
      <div
        className={cn(
          "flex items-stretch overflow-hidden rounded-lg border border-input bg-background",
          "focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background",
          error && "border-destructive",
        )}
      >
        <button
          type="button"
          aria-label={`Decrease ${label} by one ball`}
          onClick={() => nudge(-1)}
          className="flex h-11 w-11 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-accent active:bg-accent"
        >
          <Minus className="h-4 w-4" />
        </button>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/[^0-9.]/g, ""))}
          onBlur={() => {
            if (!/^\d{1,3}(\.[0-5])?$/.test(value)) onChange("0")
          }}
          placeholder="0.0"
          className="h-11 w-full min-w-0 border-x border-input bg-transparent text-center text-lg font-semibold tabular-nums outline-none"
        />
        <button
          type="button"
          aria-label={`Increase ${label} by one ball`}
          onClick={() => nudge(1)}
          className="flex h-11 w-11 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:bg-accent active:bg-accent"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
      {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
    </div>
  )
}
